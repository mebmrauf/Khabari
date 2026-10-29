"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { formatAddress, money, shortId } from "../../utils/format";
import { useCatalogue, useT, useDates, type TranslationKey } from "../../i18n";
import { useLocationSharing, stopSharingUnless } from "../useLocationSharing";
import { useDialog } from "../ui/DialogProvider";
import { MapPin, Phone, Radio, X } from "lucide-react";
import type { Order } from "../../types";
import type { MyShop } from "./types";

const NEXT_STEP: Partial<Record<Order["status"], { status: Order["status"]; key: TranslationKey }>> = {
  Accepted: { status: "Preparing", key: "shop.markPreparing" },
  Preparing: { status: "Out for Delivery", key: "shop.markOut" },
  "Out for Delivery": { status: "Delivered", key: "shop.markDelivered" },
};

export default function OrdersTab({ store, refreshKey }: { store: MyShop; refreshKey: number }) {
  const t = useT();
  const catalogue = useCatalogue();
  const dates = useDates();
  const dialog = useDialog();
  const [filter, setFilter] = useState<"active" | "all">("active");
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  // orderId -> products the shop doesn't have
  const [missing, setMissing] = useState<Record<string, string[]>>({});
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
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const toggleMissing = (orderId: string, productId: string) => {
    const current = missing[orderId] || [];
    setMissing({ ...missing, [orderId]: current.includes(productId) ? current.filter(id => id !== productId) : [...current, productId] });
  };

  const reject = async (orderId: string) => {
    const reason = await dialog.prompt({ title: t("shop.reject"), label: t("shop.rejectReason"), required: true, multiline: true, confirmLabel: t("shop.reject") });
    if (reason?.trim()) act("reject", { orderId, reason: reason.trim() });
  };

  if (loading) return <div className="skeleton h-40 rounded-2xl" />;

  return (
    <div className="space-y-4">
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
        const orderMissing = missing[order._id] || [];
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
            </div>

            <div>
              {order.status === "Pending" && <p className="text-sm font-semibold text-gray-500 mb-2">{t("shop.unavailableHint")}</p>}
              <ul className="divide-y divide-gray-50">
                {order.items.map(item => (
                  <li key={item.product} className={`py-2 flex items-center justify-between gap-3 text-sm ${item.unavailable ? "opacity-50 line-through" : ""}`}>
                    <label className="flex items-center gap-2">
                      {order.status === "Pending" && (
                        <input type="checkbox" checked={orderMissing.includes(item.product)} onChange={() => toggleMissing(order._id, item.product)} className="accent-red-600 w-5 h-5" />
                      )}
                      <span>{catalogue.name(item)} · <b>{catalogue.qty(item.quantity, item.unit)}</b></span>
                    </label>
                    <span>{money(item.lineTotal)}{item.unavailable ? ` · ${t("shop.unavailable")}` : ""}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {order.status === "Pending" && (
                <>
                  <button disabled={busy === order._id} onClick={() => act("accept", { orderId: order._id, unavailable: orderMissing })} className="btn-primary">
                    {orderMissing.length ? t("shop.acceptWithout") : t("shop.accept")}
                  </button>
                  <button disabled={busy === order._id} onClick={() => reject(order._id)} className="btn-danger">{t("shop.reject")}</button>
                </>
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

              {next && (selfDelivering || next.status !== "Delivered") && (
                <button disabled={busy === order._id} onClick={() => { act("status", { orderId: order._id, status: next.status }); if (next.status === "Delivered") stop(); }} className="btn-primary">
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
