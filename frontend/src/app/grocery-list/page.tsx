"use client";
import { useContext, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { formatQuantity, money } from "../../utils/format";
import { ShopStatus } from "../../components/ShopCard";
import LocationModal from "../../components/LocationModal";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import { ClipboardList, CalendarDays, MapPin, Store, AlertTriangle, ShoppingCart } from "lucide-react";
import { useDialog } from "../../components/ui/DialogProvider";
import type { GroceryItem, GroceryQuote } from "../../types";

type GroceryList = { items: GroceryItem[]; unmatched: { name: string; quantity: number; unit: string }[] };

export default function GroceryListPage() {
  const { token, authLoading, navigate, deliveryLocation, cart, replaceCart } = useContext(ShopContext)!;
  const dialog = useDialog();
  const [list, setList] = useState<GroceryList | null>(null);
  const [quotes, setQuotes] = useState<GroceryQuote[]>([]);
  const [loading, setLoading] = useState(true);
  const [locationOpen, setLocationOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await axiosInstance.get("/api/cart/my-cart", { params: deliveryLocation || {} });
      setList(res.data.cart);
      setQuotes(res.data.quotes);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to load your bazar list"));
    } finally {
      setLoading(false);
    }
  }, [deliveryLocation]);

  useEffect(() => {
    if (authLoading) return;
    if (!token) { navigate.push("/login"); return; }
    load();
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

  // Puts the items this shop has into the cart and goes to checkout
  const orderFrom = async (quote: GroceryQuote) => {
    if (!list) return;
    if (cart && Object.keys(cart.items).length > 0 && !await dialog.confirm({ title: "Replace your cart?", message: `Your cart has items from ${cart.storeName}. They will be replaced with your bazar list from ${quote.storeName}.`, confirmLabel: "Replace cart" })) return;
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
          title="No bazar list yet"
          description="Plan your meals for the week, then tap “Make bazar list” in the planner."
          action={<Link href="/planner" className="btn-primary"><CalendarDays className="w-5 h-5" aria-hidden />Open the planner</Link>}
        />
      </div>
    );
  }

  const wanted = list.items.filter(i => !i.checked).length;

  return (
    <div className="page">
      <PageHeader eyebrow="From your meal plan" title="Your bazar list" description="Tick what you already have at home, then choose a shop to order the rest." />

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <h2 className="font-bold text-stone-900">What you need ({wanted} of {list.items.length})</h2>
          <div className="panel divide-y divide-stone-100 overflow-hidden">
            {list.items.map(item => (
              <label key={item._id} className={`px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer ${item.checked ? "bg-stone-50" : "hover:bg-orange-50/50"}`}>
                <span className="flex items-center gap-3">
                  <input type="checkbox" checked={item.checked} onChange={() => toggle(item)} className="w-5 h-5 accent-orange-600" />
                  <span className={item.checked ? "text-gray-400 line-through" : "font-semibold text-stone-900"}>{item.name}</span>
                </span>
                <span className="text-gray-500">{formatQuantity(item.quantity, item.unit)}</span>
              </label>
            ))}
          </div>
          {list.unmatched.length > 0 && (
            <div className="flex gap-3 rounded-xl bg-amber-50 border border-amber-200 p-4 text-amber-900">
              <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" aria-hidden />
              <div>
                <p className="font-semibold">Buy these separately</p>
                <p className="text-sm mt-0.5">Not in our catalogue yet: {list.unmatched.map(u => `${u.name} (${u.quantity} ${u.unit})`).join(", ")}</p>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-3 space-y-4">
          <h2 className="font-bold text-stone-900">Compare shops near you</h2>
          {!deliveryLocation ? (
            <EmptyState icon={MapPin} title="Where should we deliver?" description="Set your location to see which shops can supply your list and what it costs." action={<button onClick={() => setLocationOpen(true)} className="btn-primary">Set delivery location</button>} />
          ) : quotes.length === 0 ? (
            <EmptyState icon={Store} title="No shops deliver here yet" description="We're adding neighbourhood shops every week." />
          ) : wanted === 0 ? (
            <p className="panel p-6 text-gray-500">Everything is ticked off. Nothing to buy.</p>
          ) : (
            quotes.map((quote, i) => (
              <div key={quote._id} className={`panel p-4 sm:p-5 ${i === 0 ? "!border-orange-400 ring-1 ring-orange-400" : ""}`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Link href={`/shop/${quote._id}`} className="font-bold text-lg text-stone-900 hover:text-orange-700">{quote.storeName}</Link>
                      {i === 0 && <span className="badge badge-orange">Best match</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500 mt-1">
                      <span>{quote.distanceKm} km</span>
                      <ShopStatus shop={quote} />
                      <span>Delivery {money(quote.deliveryFee)}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xl font-bold text-stone-900">{money(quote.total)}</p>
                    <p className="text-sm text-gray-500">{quote.available.length} of {wanted} items</p>
                  </div>
                </div>
                {quote.missing.length > 0 && <p className="text-sm text-gray-500 mt-3">Doesn&apos;t have: {quote.missing.join(", ")}</p>}
                <button
                  onClick={() => orderFrom(quote)}
                  disabled={quote.available.length === 0 || !quote.isOpen}
                  className={`mt-4 btn-block ${i === 0 ? "btn-primary" : "btn-secondary"}`}
                >
                  {quote.isOpen ? <><ShoppingCart className="w-5 h-5" aria-hidden />Order {quote.available.length} items here</> : "Closed now"}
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
