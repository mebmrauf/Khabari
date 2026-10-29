"use client";
import { useContext, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { MapPin, Search, Store, Truck, ShoppingCart, ArrowRight, AlertTriangle, Plus, Star } from "lucide-react";
import { ShopContext } from "../../../context/ShopContext";
import axiosInstance from "../../../utils/axiosInstance";
import { defaultQuantity } from "../../../utils/format";
import { ShopStatus, Rating, ShopBadges } from "../../../components/ShopCard";
import QuantityInput from "../../../components/QuantityInput";
import SafeImage from "../../../components/ui/SafeImage";
import EmptyState from "../../../components/ui/EmptyState";
import type { Product, Shop } from "../../../types";
import { useT, useCatalogue, useMoney, useDates } from "../../../i18n";

const PAGE = 30;

export default function Storefront() {
  const money = useMoney();
  const { id } = useParams<{ id: string }>();
  const { deliveryLocation, addToCart, setCartQuantity, cart, categories } = useContext(ShopContext)!;
  const [shop, setShop] = useState<Shop | null>(null);
  const [products, setProducts] = useState<Product[] | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  // Products are drawn 30 at a time: fewer images and buttons for a cheap phone to handle
  const [shown, setShown] = useState(PAGE);
  const t = useT();
  const catalogue = useCatalogue();
  const dates = useDates();

  useEffect(() => {
    axiosInstance.get(`/api/stores/${id}`, { params: deliveryLocation || {} })
      .then(res => setShop(res.data.store))
      .catch(() => setNotFound(true));
    axiosInstance.get("/api/product/list", { params: { storeId: id, limit: 500 } })
      .then(res => setProducts(res.data.products))
      .catch(() => setProducts([]));
  }, [id, deliveryLocation]);

  const visible = useMemo(() => (products || []).filter(p =>
    (!category || p.category === category) &&
    (!query || `${p.name} ${p.nameBn || ""} ${(p.aliases || []).join(" ")}`.toLowerCase().includes(query.toLowerCase()))
  ), [products, category, query]);

  const shopCategories = categories.filter(c => (products || []).some(p => p.category === c.value));
  const cartHere = cart?.storeId === id ? cart : null;
  const cartTotal = cartHere && products
    ? Object.entries(cartHere.items).reduce((sum, [pid, qty]) => sum + (products.find(p => p._id === pid)?.shopPrice || 0) * qty, 0)
    : 0;

  if (notFound) {
    return <div className="page page-narrow"><EmptyState icon={Store} title={t("store.notFound")} description={t("store.notFoundText")} action={<Link href="/shops" className="btn-primary">{t("store.seeNearby")}</Link>} /></div>;
  }
  if (!shop) return <div className="page"><div className="skeleton h-44 rounded-2xl" /></div>;

  const canOrder = shop.isOpen && shop.deliversHere !== false;

  return (
    <div className="page">
      {/* Shop header */}
      <div className="panel overflow-hidden mb-5">
        <div className="flex flex-col sm:flex-row">
          {/* Without a photo, no placeholder: on a phone it would push the products off the first screen */}
          {shop.photos?.[0] && <SafeImage width={1000} src={shop.photos[0]} alt="" className="w-full sm:w-56 h-36 sm:h-auto object-cover flex-shrink-0" fallbackIcon={Store} />}
          <div className="p-4 sm:p-6 space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h1 className="text-2xl font-bold text-stone-900">{shop.storeName}</h1>
              <Rating rating={shop.rating} count={shop.reviewCount} />
            </div>
            <p className="flex items-center gap-1.5 text-gray-500">
              <MapPin className="w-4 h-4 flex-shrink-0" aria-hidden />
              <span>{[shop.address.street, shop.address.area, shop.address.city].filter(Boolean).join(", ")}{shop.distanceKm !== undefined ? ` · ${t("shopCard.kmAway", { km: shop.distanceKm })}` : ""}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <ShopStatus shop={shop} />
              <ShopBadges shop={shop} />
              <span className="badge badge-gray"><Truck className="w-3.5 h-3.5" aria-hidden />{t("store.delivery", { fee: money(shop.deliveryFee) })}</span>
              {shop.minOrder > 0 && <span className="badge badge-gray">{t("store.minOrder", { amount: money(shop.minOrder) })}</span>}
            </div>
          </div>
        </div>
        {(shop.deliversHere === false || !deliveryLocation) && (
          <div className={`flex items-start gap-2 px-4 sm:px-6 py-3 text-sm border-t ${shop.deliversHere === false ? "bg-red-50 border-red-100 text-red-800" : "bg-amber-50 border-amber-100 text-amber-900"}`}>
            <AlertTriangle className="w-5 h-5 flex-shrink-0" aria-hidden />
            {shop.deliversHere === false
              ? <span>{t("store.noDelivery", { km: shop.deliveryRadiusKm })} <Link href="/shops" className="font-semibold underline">{t("store.findNearer")}</Link></span>
              : <span>{t("store.setLocation")}</span>}
          </div>
        )}
      </div>

      {/* Search and categories */}
      <div className="sticky top-16 z-30 -mx-4 px-4 sm:mx-0 sm:px-0 py-3 bg-[var(--canvas)]/95 backdrop-blur space-y-3">
        <label className="relative block max-w-md">
          <span className="sr-only">{t("store.search")}</span>
          <Search className="w-5 h-5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
          <input className="input-field !pl-10" placeholder={t("store.search")} value={query} onChange={e => { setQuery(e.target.value); setShown(PAGE); }} />
        </label>
        {shopCategories.length > 1 && (
          <div className="flex gap-2 overflow-x-auto scroll-chips pb-1 -mx-4 px-4 sm:mx-0 sm:px-0" role="group" aria-label={t("store.categories")}>
            {[{ value: "", name: t("store.all"), _id: "all" }, ...shopCategories].map(c => (
              <button
                key={c._id}
                aria-pressed={category === c.value}
                onClick={() => { setCategory(c.value); setShown(PAGE); }}
                className={`btn-sm whitespace-nowrap rounded-full border px-4 font-semibold ${category === c.value ? "bg-orange-600 border-orange-600 text-white" : "bg-white border-stone-300 text-stone-700 hover:border-orange-300"}`}
              >
                {catalogue.name(c)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Products */}
      {products === null ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 mt-2">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton h-72 rounded-2xl" />)}</div>
      ) : visible.length === 0 ? (
        <EmptyState icon={Search} title={products.length === 0 ? t("store.noProducts") : t("store.noMatch")} description={products.length === 0 ? t("store.noProductsText") : t("store.noMatchText")} />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 mt-2">
          {visible.slice(0, shown).map(p => {
            const inCart = cartHere?.items[p._id];
            return (
              <div key={p._id} className="card flex flex-col">
                <Link href={`/product/${p._id}`} className="product-image-wrapper aspect-square block" tabIndex={-1} aria-hidden>
                  <SafeImage src={p.image?.[0]} label={catalogue.name(p)} className="w-full h-full object-cover" />
                </Link>
                <div className="p-3 sm:p-4 flex flex-col gap-1 flex-1">
                  <Link href={`/product/${p._id}`} className="font-semibold text-stone-900 leading-snug line-clamp-2 hover:text-orange-700">{catalogue.name(p)}</Link>
                  {p.nameBn && <p className="text-sm text-gray-500 truncate">{catalogue.name(p) === p.name ? p.nameBn : p.name}</p>}
                  <p className="mt-1">
                    <span className="text-lg font-bold text-stone-900">{money(p.shopPrice ?? p.price)}</span>
                    <span className="text-sm text-gray-500"> / {catalogue.unit(p.unit)}</span>
                  </p>
                  {p.previousPrice !== undefined && p.priceChangedAt && (
                    <p className={`text-xs ${p.previousPrice < (p.shopPrice ?? 0) ? "text-red-700" : "text-green-700"}`}>
                      {t("store.priceWas", { price: money(p.previousPrice), date: dates.date(p.priceChangedAt, { day: "numeric", month: "short" }) })}
                    </p>
                  )}
                  <div className="mt-auto pt-2">
                    {!p.inStock ? (
                      <p className="text-sm font-semibold text-gray-500 py-2.5">{t("store.outOfStock")}</p>
                    ) : inCart ? (
                      <QuantityInput value={inCart} unit={p.unit} min={0} label={catalogue.name(p)} onChange={v => setCartQuantity(p._id, v)} />
                    ) : (
                      <button
                        onClick={() => addToCart(shop, p._id, defaultQuantity(p.unit), { silent: true })}
                        disabled={!canOrder}
                        className="btn-outline btn-block"
                        aria-label={t("store.addToCart", { name: catalogue.name(p) })}
                      >
                        <Plus className="w-4 h-4" aria-hidden /> {t("store.add")}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {products && visible.length > shown && (
        <button onClick={() => setShown(shown + PAGE)} className="btn-secondary btn-block mt-4">{t("store.showMore", { count: visible.length - shown })}</button>
      )}

      {/* Reviews */}
      {shop.reviews && shop.reviews.length > 0 && (
        <section className="mt-12">
          <h2 className="text-xl font-bold text-stone-900 mb-4">{t("store.reviews")}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {shop.reviews.map((r, i) => (
              <div key={i} className="panel p-4">
                <div className="flex items-center gap-2">
                  <span className="flex" aria-label={t("store.stars", { rating: r.rating })}>
                    {[1, 2, 3, 4, 5].map(n => <Star key={n} className={`w-4 h-4 ${n <= r.rating ? "fill-amber-400 text-amber-400" : "text-stone-300"}`} aria-hidden />)}
                  </span>
                  <span className="text-sm font-semibold text-stone-700">{r.name}</span>
                </div>
                {r.comment && <p className="text-gray-500 mt-1.5">{r.comment}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Floating cart summary */}
      {cartHere && Object.keys(cartHere.items).length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] lg:bottom-6 z-40 px-4 pointer-events-none">
          <Link href="/cart" className="pointer-events-auto max-w-xl mx-auto flex items-center justify-between gap-3 rounded-2xl bg-orange-600 hover:bg-orange-700 text-white px-5 py-3.5 shadow-lg">
            <span className="flex items-center gap-2 font-semibold">
              <ShoppingCart className="w-5 h-5" aria-hidden />
              {t(Object.keys(cartHere.items).length === 1 ? "store.items.one" : "store.items.other", { count: Object.keys(cartHere.items).length })} · {money(Math.round(cartTotal * 100) / 100)}
            </span>
            <span className="flex items-center gap-1 font-semibold">{t("store.viewCart")} <ArrowRight className="w-4 h-4" aria-hidden /></span>
          </Link>
        </div>
      )}
    </div>
  );
}
