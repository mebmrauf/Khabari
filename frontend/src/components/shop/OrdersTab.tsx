"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { formatAddress, latinDigits, shortId } from "../../utils/format";
import { useCatalogue, useT, useDates, type TranslationKey, useMoney } from "../../i18n";
import { useLocationSharing, stopSharingUnless } from "../useLocationSharing";
import { useDialog } from "../ui/DialogProvider";
import { Camera, MapPin, Phone, Radio, X } from "lucide-react";
import type { Order } from "../../types";
import type { MyShop } from "./types";
import ShopComplaints from "./ShopComplaints";
import { shrinkImage } from "../../utils/shrinkImage";

// The shop's edits to one item before sending them: can't supply, real weight, or a replacement
type ItemEdit = { unavailable?: boolean; quantity?: string; replaceWith?: string };
const WEIGHED = ["kg", "g", "l", "ml"];
const EDITABLE: Order["status"][] = ["Pending", "Accepted", "Preparing"];

const NEXT_STEP: Partial<Record<Order["status"], { status: Order["status"]; key: TranslationKey }>> = {
  Accepted: { status: "Preparing", key: "shop.markPreparing" },
  Preparing: { status: "Out for Delivery", key: "shop.markOut" },
  "Out for Delivery": { status: "Delivered", key: "shop.markDelivered" },
};

export default function OrdersTab({ store, refreshKey }: { store: MyShop; refreshKey: number }) {
  const money = useMoney();
  const t = useT();
  const catalogue = useCatalogue();
  const dates = useDates();
  const dialog = useDialog();
  const [filter, setFilter] = useState<"active" | "all">("active");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  // orderId -> item index -> edit
  const [edits, setEdits] = useState<Record<string, Record<number, ItemEdit>>>({});
  const { sharingOrder, start, stop } = useLocationSharing();
  // The order whose action is being sent; its buttons stay disabled so a second tap on 3G does nothing
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await axiosInstance.get("/api/shopkeeper/orders", { params: { status: filter === "active" ? "active" : undefined } });
      setOrders(res.data.orders);
      // The active list holds every order out for delivery
      if (filter === "active") stopSharingUnless(res.data.orders);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    queueMicrotask(() => {
      load();
    });
  }, [load, refreshKey]);

  const act = async (path: string, body: { orderId: string } & Record<string, unknown>, message?: string) => {
    if (busy) return;
    setBusy(body.orderId);
    try {
      const res = await axiosInstance.put(`/api/shopkeeper/orders/${path}`, body);
      toast.success(message || res.data.message);
      setEdits(prev => {
        const rest = { ...prev };
        delete rest[body.orderId];
        return rest;
      });
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const edit = (orderId: string, index: number, change: ItemEdit) =>
    setEdits(prev => ({ ...prev, [orderId]: { ...prev[orderId], [index]: { ...prev[orderId]?.[index], ...change } } }));

  // Only real changes go to the server: a weight equal to the ordered one is no change
  const changesFor = (order: Order) => Object.entries(edits[order._id] || {}).flatMap(([i, e]) => {
    const index = Number(i);
    const quantity = e.quantity ? Number(latinDigits(e.quantity)) : undefined;
    const change = {
      index,
      ...(e.unavailable && { unavailable: true }),
      ...(!e.unavailable && e.replaceWith && { replaceWith: e.replaceWith }),
      ...(!e.unavailable && quantity && quantity !== order.items[index].quantity && { quantity }),
    };
    return Object.keys(change).length > 1 ? [change] : [];
  });

  // The customer's delivery code is needed to mark an order delivered (they read it from their app or notification)
  const deliver = async (orderId: string) => {
    const code = await dialog.prompt({ title: t("shop.markDelivered"), label: t("shop.deliveryCode"), required: true, confirmLabel: t("shop.markDelivered") });
    if (!code?.trim()) return;
    stop();
    act("status", { orderId, status: "Delivered", code: latinDigits(code.trim()) });
  };

  const sendPhoto = async (orderId: string, file: File | undefined) => {
    if (!file || busy) return;
    setBusy(orderId);
    try {
      const form = new FormData();
      form.append("orderId", orderId);
      form.append("photo", await shrinkImage(file));
      const res = await axiosInstance.post("/api/shopkeeper/orders/photo", form, { timeout: 60000 });
      toast.success(res.data.message);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const reject = async (orderId: string) => {
    const reason = await dialog.prompt({ title: t("shop.reject"), label: t("shop.rejectReason"), required: true, multiline: true, confirmLabel: t("shop.reject") });
    if (reason?.trim()) act("reject", { orderId, reason: reason.trim() });
  };

  if (loading) return <div className="skeleton h-40 rounded-2xl" />;

  return (
    <div className="space-y-4">
      <ShopComplaints refreshKey={refreshKey} />
      <div className="flex gap-2">
        {(["active", "all"] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f} className={`btn-sm rounded-full border px-4 font-semibold ${filter === f ? "bg-stone-900 border-stone-900 text-white" : "bg-white border-stone-300 text-stone-700"}`}>
            {t(f === "active" ? "shop.filter.active" : "shop.filter.all")}
          </button>
        ))}
      </div>

      {orders.length === 0 && <p className="text-center text-gray-500 py-12">{t("shop.noOrders")}</p>}

      {orders.map(order => {
        const customer = typeof order.user === "object" ? order.user : null;
        const next = NEXT_STEP[order.status];
        const selfDelivering = !order.rider;
        const changes = changesFor(order);
        const editable = EDITABLE.includes(order.status);
        return (
          <div key={order._id} className={`panel p-4 sm:p-5 space-y-4 ${order.status === "Pending" ? "!border-orange-400 ring-1 ring-orange-400" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-bold text-gray-900">{shortId(order._id)} · <span className="text-orange-700">{t(`shop.status.${order.status}` as TranslationKey)}</span></p>
                <p className="text-xs text-gray-500">{dates.dateTime(order.createdAt)}</p>
              </div>
              <div className="text-right">
                <p className="text-xl font-bold text-gray-900">{money(order.totalAmount)}</p>
                <p className="text-xs text-gray-500">{order.paymentMethod === "COD" ? t("shop.cod") : t("shop.paidOnline")}</p>
              </div>
            </div>

            <div className="text-stone-700 bg-stone-50 rounded-xl p-3">
              <p className="flex flex-wrap items-center gap-x-2"><b>{t("shop.customer")}:</b> {order.address.fullName}{customer ? ` (${customer.name})` : ""}
                <a href={`tel:${order.address.phone}`} className="inline-flex items-center gap-1 text-orange-700 font-semibold"><Phone className="w-4 h-4" aria-hidden />{order.address.phone}</a></p>
              <p className="flex items-start gap-1.5 text-gray-500 mt-1"><MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden />{formatAddress(order.address)}{order.address.notes ? ` · ${order.address.notes}` : ""}</p>
              {editable && <p className="mt-1"><b>{t("shop.ifMissing")}:</b> {t(`cart.ifMissing.${order.ifMissing || "call"}`)}</p>}
              {order.wantsPhoto && editable && <p className="mt-1 font-semibold text-orange-700">{t("shop.wantsPhoto")}</p>}
            </div>

            <div>
              {editable && <p className="text-sm font-semibold text-gray-500 mb-2">{t("shop.unavailableHint")}</p>}
              <ul className="divide-y divide-gray-50">
                {order.items.map((item, index) => {
                  const e = edits[order._id]?.[index] || {};
                  const replacements = store.inventory.filter(i => i.inStock && i.product.unit === item.unit && i.product._id !== item.product);
                  const choice = item.ifMissing || order.ifMissing || "call";
                  return (
                    <li key={index} className="py-2 text-sm flex flex-wrap items-center gap-x-4 gap-y-2">
                      {/* One line when there is room: item, weight, replacement, price; on phones the controls go under the item */}
                      <label className={`flex items-center gap-2 flex-1 min-w-0 ${item.unavailable || e.unavailable ? "opacity-50 line-through" : ""}`}>
                        {editable && !item.unavailable && (
                          <input type="checkbox" checked={!!e.unavailable} onChange={() => edit(order._id, index, { unavailable: !e.unavailable })} className="accent-red-600 w-5 h-5 flex-shrink-0" aria-label={t("shop.markUnavailable", { name: catalogue.name(item) })} />
                        )}
                        <span>{catalogue.name(item)} · <b>{catalogue.qty(item.quantity, item.unit)}</b>{item.replacedFrom ? ` · ${t("shop.replacedFrom", { name: item.replacedFrom })}` : ""}
                          {item.ifMissing && editable ? <span className="text-orange-700"> · {t("shop.itemChoice", { choice: t(`cart.ifMissing.${item.ifMissing}`) })}</span> : null}</span>
                      </label>
                      <span className={`whitespace-nowrap md:order-last ${item.unavailable || e.unavailable ? "opacity-50 line-through" : ""}`}>{money(item.lineTotal)}{item.unavailable ? ` · ${t("shop.unavailable")}` : ""}</span>
                      {editable && !item.unavailable && !e.unavailable && (WEIGHED.includes(item.unit) || (choice !== "remove" && !item.replacedFrom && replacements.length > 0)) && (
                        <div className="flex flex-wrap items-center gap-2 w-full pl-7 md:w-auto md:pl-0">
                          {WEIGHED.includes(item.unit) && (
                            <label className="flex items-center gap-2">
                              <span className="text-gray-500 whitespace-nowrap">{t("shop.weighed")}</span>
                              <input inputMode="decimal" value={e.quantity ?? ""} placeholder={catalogue.num(item.orderedQuantity ?? item.quantity)} onChange={ev => edit(order._id, index, { quantity: ev.target.value })} className="input-field !w-20 !min-h-10 !py-1.5 text-center" />
                              <span className="text-gray-500">{catalogue.unit(item.unit)}</span>
                            </label>
                          )}
                          {choice !== "remove" && !item.replacedFrom && replacements.length > 0 && (
                            <select value={e.replaceWith || ""} onChange={ev => edit(order._id, index, { replaceWith: ev.target.value || undefined })} aria-label={t("shop.replaceWith")} className="input-field !min-h-10 !py-1.5 md:!w-48">
                              <option value="">{t("shop.replaceWith")}</option>
                              {replacements.map(r => <option key={r.product._id} value={r.product._id}>{catalogue.name(r.product)} · {money(r.price)}</option>)}
                            </select>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {editable && <p className="text-xs text-gray-500 mt-2">{t("shop.changeRules")}</p>}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {order.status === "Pending" && (
                <>
                  <button disabled={busy === order._id} onClick={() => act("accept", { orderId: order._id, changes })} className="btn-primary">
                    {changes.length ? t("shop.acceptWithChanges") : t("shop.accept")}
                  </button>
                  <button disabled={busy === order._id} onClick={() => reject(order._id)} className="btn-danger">{t("shop.reject")}</button>
                </>
              )}

              {order.status !== "Pending" && editable && changes.length > 0 && (
                <button disabled={busy === order._id} onClick={() => act("adjust", { orderId: order._id, changes })} className="btn-primary">{t("shop.saveChanges")}</button>
              )}

              {["Accepted", "Preparing", "Out for Delivery"].includes(order.status) && (
                <label className="flex items-center gap-2 text-sm">
                  <span className="text-gray-500">{t("shop.assign")}:</span>
                  <select
                    value={order.rider?._id || ""}
                    disabled={busy === order._id}
                    onChange={e => act("assign", { orderId: order._id, riderId: e.target.value || null })}
                    className="input-field !w-auto !min-h-10 !py-1.5"
                  >
                    <option value="">{t("shop.self")}</option>
                    {store.riders.map(r => <option key={r._id} value={r._id}>{r.name}</option>)}
                  </select>
                </label>
              )}

              {["Accepted", "Preparing", "Out for Delivery"].includes(order.status) && selfDelivering && (
                <input
                  key={order.deliveryName || ""}
                  defaultValue={order.deliveryName || ""}
                  maxLength={60}
                  aria-label={t("shop.deliveryName")}
                  placeholder={t("shop.deliveryName")}
                  onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
                  onBlur={e => { const deliveryName = e.target.value.trim(); if (deliveryName !== (order.deliveryName || "")) act("assign", { orderId: order._id, riderId: null, deliveryName }); }}
                  className="input-field sm:!w-64 !min-h-10 !py-1.5"
                />
              )}

              {editable && order.status !== "Pending" && (order.packingPhotos?.length || 0) < 3 && (
                <label className={`btn-secondary cursor-pointer ${order.wantsPhoto && !order.packingPhotos?.length ? "!border-orange-500" : ""}`}>
                  <Camera className="w-4 h-4" aria-hidden />{order.packingPhotos?.length ? t("shop.photoSent", { count: order.packingPhotos.length }) : t("shop.sendPhoto")}
                  <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy === order._id} onChange={e => sendPhoto(order._id, e.target.files?.[0])} />
                </label>
              )}

              {next && (selfDelivering || next.status !== "Delivered") && (
                <button disabled={busy === order._id} onClick={() => next.status === "Delivered" ? deliver(order._id) : act("status", { orderId: order._id, status: next.status })} className="btn-primary">
                  {t(next.key)}
                </button>
              )}

              {order.status === "Out for Delivery" && selfDelivering && (
                <button
                  onClick={() => sharingOrder === order._id ? stop() : start(order._id)}
                  className="btn-secondary"
                >
                  {sharingOrder === order._id ? <><X className="w-4 h-4" aria-hidden />{t("shop.stopSharing")}</> : <><Radio className="w-4 h-4" aria-hidden />{t("shop.shareLocation")}</>}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
