"use client";
import { useState, useEffect, useContext, useCallback } from "react";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { formatAddress, shortId, latinDigits } from "../../utils/format";
import { useCatalogue, useT, useTranslatorRef, type TranslationKey, useMoney } from "../../i18n";
import { useLocationSharing, stopSharingUnless } from "../../components/useLocationSharing";
import { useDialog } from "../../components/ui/DialogProvider";
import { Store, Phone, Navigation, Radio, X, CheckCircle2, Bike, RefreshCw, Wallet, WifiOff } from "lucide-react";
import EmptyState from "../../components/ui/EmptyState";
import type { Order } from "../../types";

type RiderOrder = Omit<Order, "store"> & { store: { storeName: string; phone: string; address: { street: string; area: string } } };

export default function RiderDashboard() {
  const money = useMoney();
  const { role, authLoading, token, socket, liveVersion } = useContext(ShopContext)!;
  const t = useT();
  const catalogue = useCatalogue();
  const translateRef = useTranslatorRef();
  const dialog = useDialog();
  const [data, setData] = useState<{ store: { storeName: string } | null; active: RiderOrder[]; recent: RiderOrder[]; cashToHandOver: number } | null>(null);
  const { sharingOrder, start, stop } = useLocationSharing();

  const [loadFailed, setLoadFailed] = useState(false);
  const load = useCallback(async () => {
    setLoadFailed(false);
    try {
      const res = await axiosInstance.get("/api/rider/deliveries");
      setData(res.data);
      stopSharingUnless(res.data.active);
    } catch (err) {
      setLoadFailed(true);
      toast.error(getErrorMessage(err, translateRef.current("rider.loadFailed")));
    }
  }, [translateRef]);

  useEffect(() => {
    if (!authLoading && token && role === "delivery") {
      queueMicrotask(() => {
        load();
      });
    }
  }, [authLoading, token, role, load]);

  // Reload deliveries assigned while the live connection was down
  useEffect(() => {
    if (liveVersion) queueMicrotask(() => load());
  }, [liveVersion, load]);

  // The shop assigning a new delivery arrives as a notification
  useEffect(() => {
    if (!socket) return;
    const onNotification = (n: { type: string }) => { if (n.type === "order") load(); };
    socket.on("newNotification", onNotification);
    return () => {
      socket.off("newNotification", onNotification);
    };
  }, [socket, load]);

  const updateStatus = async (order: RiderOrder, status: "Out for Delivery" | "Delivered") => {
    // Delivering needs the customer's code; for cash orders the prompt also reminds the rider to collect
    let code: string | undefined;
    if (status === "Delivered") {
      const entered = await dialog.prompt({
        title: t("rider.delivered"),
        label: order.paymentStatus !== "Paid" ? `${t("rider.collect")} ${money(order.totalAmount)} · ${t("rider.code")}` : t("rider.code"),
        required: true, confirmLabel: t("rider.delivered"),
      });
      if (!entered?.trim()) return;
      code = latinDigits(entered.trim());
    }
    try {
      await axiosInstance.put("/api/rider/status", { orderId: order._id, status, code });
      if (status === "Out for Delivery") start(order._id);
      if (status === "Delivered" && sharingOrder === order._id) stop();
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (authLoading) return <div className="page page-narrow"><div className="skeleton h-40 rounded-2xl" /></div>;
  if (role !== "delivery") return <div className="page page-narrow"><EmptyState icon={Bike} title={t("rider.forRiders")} description={t("rider.forRidersText")} /></div>;
  if (!data && loadFailed) {
    return (
      <div className="page page-narrow">
        <EmptyState icon={WifiOff} title={t("rider.loadFailed")} description={t("common.checkConnection")}
          action={<button onClick={load} className="btn-primary">{t("common.retry")}</button>} />
      </div>
    );
  }
  if (!data) return <div className="page page-narrow"><div className="skeleton h-40 rounded-2xl" /></div>;

  return (
    <div className="page page-narrow space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="section-title">{t("rider.title")}</h1>
          {data.store && <p className="flex items-center gap-1.5 text-gray-500 mt-1"><Store className="w-4 h-4" aria-hidden />{t("rider.for")}: <b className="text-stone-800">{data.store.storeName}</b></p>}
        </div>
        <button onClick={load} className="btn-secondary btn-sm"><RefreshCw className="w-4 h-4" aria-hidden />{t("rider.refresh")}</button>
      </div>

      {data.cashToHandOver > 0 && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex justify-between items-center gap-3">
          <span className="flex items-center gap-2 text-amber-900"><Wallet className="w-5 h-5" aria-hidden />{t("rider.cash")}</span>
          <b className="text-xl text-amber-900">{money(data.cashToHandOver)}</b>
        </div>
      )}

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-stone-900">{t("rider.active")}</h2>
        {data.active.length === 0 && <p className="panel border-dashed p-8 text-center text-gray-500">{t("rider.none")}</p>}
        {data.active.map(order => {
          const mapUrl = order.address.location
            ? `https://www.google.com/maps/dir/?api=1&destination=${order.address.location.lat},${order.address.location.lng}`
            : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(formatAddress(order.address))}`;
          return (
            <article key={order._id} className="panel p-4 sm:p-5 space-y-3">
              <div className="flex justify-between items-start gap-3">
                <div>
                  <p className="font-bold text-stone-900">{shortId(order._id)} · <span className="text-orange-700">{t(`shop.status.${order.status}` as TranslationKey)}</span></p>
                  <p className="flex items-center gap-1.5 text-sm text-gray-500"><Store className="w-4 h-4" aria-hidden />{order.store.storeName}, {order.store.address.area || order.store.address.street}</p>
                </div>
                <div className="text-right">
                  {order.paymentStatus === "Paid"
                    ? <span className="badge badge-green">{t("rider.alreadyPaid")}</span>
                    : <><span className="block text-sm text-gray-500">{t("rider.collect")}</span><b className="text-xl text-stone-900">{money(order.totalAmount)}</b></>}
                </div>
              </div>

              <div className="bg-stone-50 rounded-xl p-3">
                <p className="font-semibold text-stone-900">{order.address.fullName}</p>
                <p className="text-stone-700">{formatAddress(order.address)}</p>
                {order.address.notes && <p className="text-gray-500 text-sm mt-1">{order.address.notes}</p>}
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <a href={`tel:${order.address.phone}`} className="btn-secondary btn-sm"><Phone className="w-4 h-4" aria-hidden />{t("rider.call")}</a>
                  <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary btn-sm"><Navigation className="w-4 h-4" aria-hidden />{t("rider.map")}</a>
                </div>
              </div>

              <details>
                <summary className="cursor-pointer font-semibold text-stone-700 py-1">{t("shop.items")} ({order.items.filter(i => !i.unavailable).length})</summary>
                <ul className="mt-2 space-y-1 text-stone-700">
                  {order.items.filter(i => !i.unavailable).map(item => <li key={item.product}>{catalogue.name(item)} · {catalogue.qty(item.quantity, item.unit)}</li>)}
                </ul>
              </details>

              <div className="flex flex-col sm:flex-row gap-2">
                {["Accepted", "Preparing"].includes(order.status) && (
                  <button onClick={() => updateStatus(order, "Out for Delivery")} className="btn-primary btn-lg flex-1"><Bike className="w-5 h-5" aria-hidden />{t("rider.start")}</button>
                )}
                {order.status === "Out for Delivery" && (
                  <>
                    <button onClick={() => sharingOrder === order._id ? stop() : start(order._id)} className="btn-secondary btn-lg flex-1">
                      {sharingOrder === order._id ? <><X className="w-5 h-5" aria-hidden />{t("shop.stopSharing")}</> : <><Radio className="w-5 h-5" aria-hidden />{t("shop.shareLocation")}</>}
                    </button>
                    <button onClick={() => updateStatus(order, "Delivered")} className="btn-primary btn-lg flex-1"><CheckCircle2 className="w-5 h-5" aria-hidden />{t("rider.delivered")}</button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {data.recent.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-stone-900 mb-3">{t("rider.recent")}</h2>
          <ul className="panel divide-y divide-stone-100">
            {data.recent.map(order => (
              <li key={order._id} className="px-4 py-3 flex justify-between gap-3">
                <span className="text-stone-800">{shortId(order._id)} · {order.address.area || order.address.city}</span>
                <span className="text-gray-500">{money(order.totalAmount)}{order.paymentMethod === "COD" ? (order.cashSettled ? ` · ${t("rider.handedOver")}` : ` · ${t("rider.cashLabel")}`) : ""}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
