"use client";
import { useContext, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useT, useCatalogue, useTranslatorRef, useMoney } from "../../i18n";
import { ShopStatus } from "../../components/ShopCard";
import LocationModal from "../../components/LocationModal";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import { ClipboardList, CalendarDays, MapPin, Store, AlertTriangle, ShoppingCart, Trash2 } from "lucide-react";
import { useDialog } from "../../components/ui/DialogProvider";
import type { GroceryItem, GroceryQuote } from "../../types";
import { returnHref } from "../../utils/next";

type GroceryList = { items: GroceryItem[]; unmatched: { name: string; quantity: number; unit: string }[] };

export default function GroceryListPage() {
  const money = useMoney();
  const { token, authLoading, navigate, deliveryLocation, cart, replaceCart } = useContext(ShopContext)!;
  const dialog = useDialog();
  const [list, setList] = useState<GroceryList | null>(null);
  const [quotes, setQuotes] = useState<GroceryQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationOpen, setLocationOpen] = useState(false);
  const t = useT();
  const translateRef = useTranslatorRef();
  const catalogue = useCatalogue();

  const load = useCallback(async () => {
    try {
      const res = await axiosInstance.get("/api/cart/my-cart", { params: deliveryLocation || {} });
      setList(res.data.cart);
      setQuotes(res.data.quotes);
    } catch (err) {
      toast.error(getErrorMessage(err, translateRef.current("list.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [deliveryLocation, translateRef]);

  useEffect(() => {
    if (authLoading) return;
    if (!token) { navigate.push(returnHref("/login")); return; }
    queueMicrotask(() => {
      load();
    });
  }, [authLoading, token, navigate, load]);

  const toggle = async (item: GroceryItem) => {
    if (!list) return;
    setList({ ...list, items: list.items.map(i => i._id === item._id ? { ...i, checked: !i.checked } : i) });
    try {
      await axiosInstance.put("/api/cart/update", { items: [{ _id: item._id, checked: !item.checked }] });
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
      load();
    }
  };

  // Takes an item off the list (shop prices are worked out again without it)
  const remove = async (item: GroceryItem) => {
    if (!list) return;
    setList({ ...list, items: list.items.filter(i => i._id !== item._id) });
    try {
      await axiosInstance.put("/api/cart/update", { items: [{ _id: item._id, remove: true }] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
    load();
  };

  // Puts the items this shop has into the cart and goes to checkout
  const orderFrom = async (quote: GroceryQuote) => {
    if (!list) return;
    if (cart && Object.keys(cart.items).length > 0 && !await dialog.confirm({ title: t("list.replaceTitle"), message: t("list.replaceText", { from: cart.storeName, to: quote.storeName }), confirmLabel: t("list.replaceConfirm") })) return;
    const available = new Set(quote.available);
    const items = Object.fromEntries(list.items.filter(i => !i.checked && available.has(i.product)).map(i => [i.product, i.quantity]));
    replaceCart({ storeId: quote._id, storeName: quote.storeName, items });
    navigate.push("/cart");
  };

  if (loading || authLoading) return <div className="page"><div className="skeleton h-64 rounded-2xl" /></div>;

  if (!list || list.items.length + list.unmatched.length === 0) {
    return (
      <div className="page page-narrow">
        <EmptyState
          icon={ClipboardList}
          title={t("list.emptyTitle")}
          description={t("list.emptyText")}
          action={<Link href="/planner" className="btn-primary"><CalendarDays className="w-5 h-5" aria-hidden />{t("list.openPlanner")}</Link>}
        />
      </div>
    );
  }

  const wanted = list.items.filter(i => !i.checked).length;

  return (
    <div className="page">
      <PageHeader eyebrow={t("list.eyebrow")} title={t("list.title")} description={t("list.intro")} />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="font-bold text-stone-900">{t("list.need", { wanted, total: list.items.length })}</h2>
          <div className="panel divide-y divide-stone-100 overflow-hidden">
            {list.items.map(item => (
              <div key={item._id} className={`pl-4 pr-2 flex items-center gap-2 ${item.checked ? "bg-stone-50" : "hover:bg-orange-50/50"}`}>
                <label className="flex-1 py-3.5 flex items-center justify-between gap-3 cursor-pointer">
                  <span className="flex items-center gap-3">
                    <input type="checkbox" checked={item.checked} onChange={() => toggle(item)} className="w-5 h-5 accent-orange-600" />
                    <span className={item.checked ? "text-gray-500 line-through" : "font-semibold text-stone-900"}>{catalogue.name(item)}</span>
                  </span>
                  <span className="text-gray-500">{catalogue.qty(item.quantity, item.unit)}</span>
                </label>
                <button onClick={() => remove(item)} className="btn-ghost !p-2 !min-h-11 !min-w-11" aria-label={t("list.remove", { name: catalogue.name(item) })}>
                  <Trash2 className="w-5 h-5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
          {list.unmatched.length > 0 && (
            <div className="flex gap-3 rounded-xl bg-amber-50 border border-amber-200 p-4 text-amber-900">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" aria-hidden />
              <div>
                <p className="font-semibold">{t("list.separately")}</p>
                <p className="text-sm mt-0.5">{t("list.notInCatalogue", { items: list.unmatched.map(u => `${u.name} (${catalogue.qty(u.quantity, u.unit)})`).join(", ") })}</p>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-3 space-y-4">
          <h2 className="font-bold text-stone-900">{t("list.compare")}</h2>
          {!deliveryLocation ? (
            <EmptyState icon={MapPin} title={t("list.setTitle")} description={t("list.setText")} action={<button onClick={() => setLocationOpen(true)} className="btn-primary">{t("shops.setButton")}</button>} />
          ) : quotes.length === 0 ? (
            <EmptyState icon={Store} title={t("list.noShops")} description={t("list.noShopsText")} />
          ) : wanted === 0 ? (
            <p className="panel p-6 text-gray-500">{t("list.allTicked")}</p>
          ) : (
            quotes.map((quote, i, all) => (
              <div key={quote._id} className={`panel p-4 sm:p-5 ${i === 0 ? "!border-orange-400 ring-1 ring-orange-400" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Link href={`/shop/${quote._id}`} className="font-bold text-lg text-stone-900 hover:text-orange-700">{quote.storeName}</Link>
                      {i === 0 && <span className="badge badge-orange">{t("list.bestMatch")}</span>}
                      {/* Best match has everything; the cheapest may be missing some items, shown below */}
                      {i > 0 && quote.total === Math.min(...all.map(q => q.total)) && <span className="badge badge-green">{t("list.lowestTotal")}</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500 mt-1">
                      <span>{t("list.km", { km: quote.distanceKm ?? 0 })}</span>
                      <ShopStatus shop={quote} />
                      <span>{t("list.delivery", { fee: money(quote.deliveryFee) })}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-stone-900">{money(quote.total)}</p>
                    <p className="text-sm text-gray-500">{t("list.itemsOf", { available: quote.available.length, wanted })}</p>
                  </div>
                </div>
                {quote.missing.length > 0 && <p className="text-sm text-gray-500 mt-3">{t("list.missing", { items: (quote.missingItems?.map(item => catalogue.name(item)) || quote.missing).join(", ") })}</p>}
                <button
                  onClick={() => orderFrom(quote)}
                  disabled={quote.available.length === 0 || !quote.isOpen}
                  className={`mt-4 btn-block ${i === 0 ? "btn-primary" : "btn-secondary"}`}
                >
                  {quote.isOpen ? <><ShoppingCart className="w-5 h-5" aria-hidden />{t("list.orderHere", { count: quote.available.length })}</> : t("list.closed")}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
      {locationOpen && <LocationModal onClose={() => setLocationOpen(false)} />}
    </div>
  );
}
