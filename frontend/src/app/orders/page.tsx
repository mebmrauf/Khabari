"use client";
import { useContext, useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { Package, Store, MapPin, Radio, Star, Check, Bike, CreditCard, X, Phone, MessageSquareWarning, RotateCcw, Share2 } from "lucide-react";
import EmptyState from "../../components/ui/EmptyState";
import PageHeader from "../../components/ui/PageHeader";
import SafeImage from "../../components/ui/SafeImage";
import { useDialog } from "../../components/ui/DialogProvider";
import { formatAddress, shortId } from "../../utils/format";
import { useT, useCatalogue, useDates, useTranslatorRef, useMoney, useLang } from "../../i18n";
import Modal from "../../components/ui/Modal";
import { shrinkImage } from "../../utils/shrinkImage";
import { latinDigits, banglaDigits } from "../../utils/format";
import { supportPhone } from "../../../../shared/site.mjs";
import type { ComplaintReason, Order, OrderStatus } from "../../types";
import { returnHref } from "../../utils/next";

const MapComponent = dynamic(() => import("../../components/MapComponent"), { ssr: false });

// WhatsApp chat with the person receiving the order (01XXXXXXXXX or +8801XXXXXXXXX)
const whatsAppLink = (phone: string, text: string) => {
  const digits = phone.replace(/\D/g, "");
  return `https://wa.me/${digits.startsWith("88") ? digits : `88${digits}`}?text=${encodeURIComponent(text)}`;
};

const STATUS_BADGE: Record<OrderStatus, string> = {
  Pending: "badge-yellow",
  Accepted: "badge-blue",
  Preparing: "badge-blue",
  "Out for Delivery": "badge-orange",
  Delivered: "badge-green",
  Cancelled: "badge-red",
  Rejected: "badge-red",
};

// Labelled progress tracker: Placed > Accepted > Preparing > On the way > Delivered
const ProgressSteps = ({ status }: { status: OrderStatus }) => {
  const t = useT();
  const current = PROGRESS.indexOf(status);
  return (
    <ol className="grid grid-cols-5 gap-1.5 sm:gap-2" aria-label={t("orders.progress", { status: t(`orders.step.${status as "Pending"}`) })}>
      {PROGRESS.map((step, i) => {
        const done = i <= current;
        return (
          <li key={step} className="flex flex-col items-center text-center gap-1.5">
            <span className={`w-full h-1.5 rounded-full ${done ? "bg-orange-600" : "bg-stone-200"}`} />
            <span className={`text-[11px] sm:text-xs leading-tight break-words ${i === current ? "font-bold text-stone-900" : done ? "text-stone-700" : "text-gray-500"}`}>{t(`orders.step.${step as "Pending"}`)}</span>
          </li>
        );
      })}
    </ol>
  );
};

const PROGRESS: OrderStatus[] = ["Pending", "Accepted", "Preparing", "Out for Delivery", "Delivered"];
const CANCELLABLE: OrderStatus[] = ["Pending", "Accepted"];
const PAGE_SIZE = 10;

export default function Orders() {
  const money = useMoney();
  const { token, authLoading, navigate, socket, liveVersion, cart, replaceCart, user } = useContext(ShopContext)!;
  // Last 10 digits, so 01XXXXXXXXX and +8801XXXXXXXXX compare equal
  const phoneKey = (phone?: string) => (phone || "").replace(/\D/g, "").slice(-10);
  const lang = useLang();
  const dialog = useDialog();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [driverLocations, setDriverLocations] = useState<Record<string, { lat: number, lng: number }>>({});
  const [trackingOpen, setTrackingOpen] = useState<Record<string, boolean>>({});
  const t = useT();
  const catalogue = useCatalogue();
  const dates = useDates();
  const translateRef = useTranslatorRef();

  const loadPage = useCallback(async (pageToLoad: number) => {
    try {
      const res = await axiosInstance.get("/api/order/my", { params: { page: pageToLoad, limit: PAGE_SIZE } });
      setOrders(prev => pageToLoad === 1 ? res.data.orders : [...prev, ...res.data.orders]);
      setHasMore(pageToLoad < res.data.pagination.pages);
      setPage(pageToLoad);
    } catch (err) {
      toast.error(getErrorMessage(err, translateRef.current("orders.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [translateRef]);

  useEffect(() => {
    if (authLoading) return;
    if (!token) { navigate.push(returnHref("/login")); return; }
    queueMicrotask(() => {
      loadPage(1);
    });
  }, [token, authLoading, navigate, loadPage]);

  // Coming back from SSLCommerz
  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("payment");
    if (!result) return;
    if (result === "success") toast.success(translateRef.current("orders.paySuccess"));
    else if (result === "cancelled") toast.info(translateRef.current("orders.payCancelled"));
    else toast.error(translateRef.current("orders.payFailedReturn"));
    window.history.replaceState(null, "", "/orders");
  }, [translateRef]);

  // Reload status changes missed while the live connection was down
  useEffect(() => {
    if (liveVersion) queueMicrotask(() => loadPage(1));
  }, [liveVersion, loadPage]);

  // Live updates: status changes arrive as notifications, driver positions as locationUpdate
  useEffect(() => {
    if (!socket) return;
    const handleLocationUpdate = (data: { orderId: string, lat: number, lng: number }) => {
      setDriverLocations(prev => ({ ...prev, [data.orderId]: { lat: data.lat, lng: data.lng } }));
    };
    const handleNotification = (notif: { type: string }) => {
      if (notif.type === "order") loadPage(1);
    };
    socket.on("locationUpdate", handleLocationUpdate);
    socket.on("newNotification", handleNotification);
    return () => {
      socket.off("locationUpdate", handleLocationUpdate);
      socket.off("newNotification", handleNotification);
    };
  }, [socket, loadPage]);

  const cancelOrder = async (orderId: string) => {
    if (!await dialog.confirm({ title: t("orders.cancelTitle"), message: t("orders.cancelText"), confirmLabel: t("orders.cancel"), cancelLabel: t("orders.keep"), danger: true })) return;
    try {
      const res = await axiosInstance.post("/api/order/cancel", { orderId });
      toast.success(res.data.message);
      loadPage(1);
    } catch (err) {
      toast.error(getErrorMessage(err, t("orders.cancelFailed")));
    }
  };

  // Fills the cart with the same products and amounts; the cart shows today's prices and stock
  const orderAgain = async (order: Order, store: { _id: string; storeName: string }) => {
    if (cart && Object.keys(cart.items).length && cart.storeId !== store._id
      && !await dialog.confirm({ title: t("orders.again"), message: t("orders.againReplace", { shop: cart.storeName }), confirmLabel: t("orders.again") })) return;
    const items = Object.fromEntries(order.items.filter(i => !i.unavailable).map(i => [i.product, i.orderedQuantity ?? i.quantity]));
    replaceCart({ storeId: store._id, storeName: store.storeName, items });
    navigate.push("/cart");
  };

  const payNow = async (orderId: string) => {
    try {
      const res = await axiosInstance.post("/api/payment/init", { orderId });
      window.location.assign(res.data.url);
    } catch (err) {
      toast.error(getErrorMessage(err, t("orders.payFailed")));
    }
  };

  if (loading) {
    return (
      <div className="page page-narrow space-y-4">
        {Array(3).fill(0).map((_, i) => <div key={i} className="skeleton h-40 rounded-2xl" />)}
      </div>
    );
  }

  return (
    <div className="page page-narrow">
      <PageHeader title={t("orders.title")} description={t("orders.intro")} />

      {orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title={t("orders.emptyTitle")}
          description={t("orders.emptyText")}
          action={<Link href="/shops" className="btn-primary"><Store className="w-5 h-5" aria-hidden />{t("orders.findShops")}</Link>}
        />
      ) : (
        <div className="space-y-5">
          {orders.map((order, i) => {
            const store = typeof order.store === "object" ? order.store : null;
            const awaitingPayment = order.paymentMethod === "Online" && ["Pending", "Failed"].includes(order.paymentStatus) && order.status === "Pending";
            const stepIndex = PROGRESS.indexOf(order.status);
            return (
              <article key={order._id} className="panel overflow-hidden animate-fade-in" style={{ animationDelay: `${(i % PAGE_SIZE) * 0.04}s` }}>
                <div className="flex flex-wrap items-start justify-between gap-3 px-4 sm:px-5 py-4 border-b border-stone-100">
                  <div className="min-w-0">
                    {store
                      ? <Link href={`/shop/${store._id}`} className="inline-flex items-center gap-2 font-bold text-stone-900 hover:text-orange-700"><Store className="w-5 h-5 text-orange-600" aria-hidden />{store.storeName}</Link>
                      : <p className="font-bold">{t("orders.shop")}</p>}
                    <p className="text-sm text-gray-500 mt-0.5">{t("orders.order", { id: shortId(order._id) })} · {dates.dateTime(order.createdAt)}</p>
                  </div>
                  <span className={`badge ${STATUS_BADGE[order.status]}`}>{t(`orders.status.${order.status}`)}</span>
                </div>

                {stepIndex >= 0 && (
                  <div className="px-4 sm:px-5 pt-4 space-y-3">
                    <ProgressSteps status={order.status} />
                    <p className="text-sm text-stone-700">
                      {order.status === "Pending" ? (awaitingPayment ? t("orders.waitingPayment") : t("orders.waitingShop")) : null}
                      {!order.rider && order.deliveryName && (
                        <span className="inline-flex items-center gap-1.5"><Bike className="w-4 h-4 text-orange-600" aria-hidden />{t("orders.rider")} <b>{order.deliveryName}</b></span>
                      )}
                      {order.rider && (
                        <span className="inline-flex items-center gap-1.5"><Bike className="w-4 h-4 text-orange-600" aria-hidden />{t("orders.rider")} <b>{order.rider.name}</b>{order.rider.phone && <> · <a href={`tel:${order.rider.phone}`} className="text-orange-700 font-semibold">{order.rider.phone}</a></>}</span>
                      )}
                    </p>
                    {order.status === "Out for Delivery" && (
                      <button onClick={() => setTrackingOpen(prev => ({ ...prev, [order._id]: !prev[order._id] }))} className="btn-secondary btn-sm">
                        {trackingOpen[order._id] ? <><X className="w-4 h-4" aria-hidden />{t("orders.hideMap")}</> : <><Radio className="w-4 h-4" aria-hidden />{t("orders.track")}</>}
                      </button>
                    )}
                  </div>
                )}

                {order.deliveryCode && ["Pending", "Accepted", "Preparing", "Out for Delivery"].includes(order.status) && (
                  <div className="mx-4 sm:mx-5 mt-3 flex items-center justify-between gap-3 rounded-xl bg-orange-50 border border-orange-200 px-3 py-2">
                    <span className="text-sm text-stone-700">{t("orders.deliveryCode")}</span>
                    <span className="text-2xl font-bold tracking-[0.3em] text-orange-700">{lang === "bn" ? banglaDigits(order.deliveryCode) : order.deliveryCode}</span>
                  </div>
                )}
                {order.deliveryCode && ["Pending", "Accepted", "Preparing", "Out for Delivery"].includes(order.status) && phoneKey(order.address.phone) !== phoneKey(user?.phone) && (
                  // Ordering for a parent or someone else: they need the code at the door, so send it to them
                  <a href={whatsAppLink(order.address.phone, t("orders.shareText", { name: order.address.fullName, shop: store?.storeName || "", order: shortId(order._id), code: order.deliveryCode }))}
                    target="_blank" rel="noreferrer" className="mx-4 sm:mx-5 mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-green-700">
                    <Share2 className="w-4 h-4" aria-hidden />{t("orders.shareCode", { name: order.address.fullName })}
                  </a>
                )}
                {!!order.packingPhotos?.length && (
                  <div className="mx-4 sm:mx-5 mt-3">
                    <p className="text-sm font-semibold text-stone-900 mb-2">{t("orders.packingPhotos")}</p>
                    <div className="flex gap-2 overflow-x-auto">
                      {order.packingPhotos.map(photo => (
                        <a key={photo} href={photo} target="_blank" rel="noreferrer"><SafeImage essential src={photo} alt={t("orders.packingPhoto")} width={480} className="w-28 h-28 rounded-xl object-cover" /></a>
                      ))}
                    </div>
                  </div>
                )}
                {order.shopNote && (
                  <p className="mx-4 sm:mx-5 mt-3 text-sm bg-stone-50 border border-stone-200 text-stone-700 rounded-xl px-3 py-2">{t("orders.shopNote", { note: order.shopNote })}</p>
                )}

                {trackingOpen[order._id] && order.status === "Out for Delivery" && (
                  <div className="px-4 sm:px-5 pt-3">
                    {driverLocations[order._id] ? (
                      <MapComponent lat={driverLocations[order._id].lat} lng={driverLocations[order._id].lng} />
                    ) : (
                      <div className="w-full h-32 bg-stone-50 rounded-2xl flex items-center justify-center border border-stone-200">
                        <p className="text-sm text-gray-500 animate-pulse">{t("orders.waitingRider")}</p>
                      </div>
                    )}
                  </div>
                )}

                <ul className="divide-y divide-stone-100 mt-2">
                  {order.items.map((item, j) => (
                    <li key={j} className={`flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3 ${item.unavailable ? "opacity-60" : ""}`}>
                      <SafeImage src={item.image} label={catalogue.name(item)} className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className={`font-semibold text-stone-900 truncate ${item.unavailable ? "line-through" : ""}`}>{catalogue.name(item)}</p>
                        <p className="text-sm text-gray-500">{catalogue.qty(item.quantity, item.unit)} × {money(item.price)}{item.unavailable ? ` · ${t("orders.notCharged")}` : ""}</p>
                        {item.replacedFrom && !item.unavailable && <p className="text-sm text-blue-700">{t("orders.replaced", { name: item.replacedFrom })}</p>}
                        {item.orderedQuantity !== undefined && item.orderedQuantity !== item.quantity && !item.unavailable && (
                          <p className="text-sm text-blue-700">{t("orders.weighed", { ordered: catalogue.qty(item.orderedQuantity, item.unit) })}</p>
                        )}
                      </div>
                      <p className="font-semibold text-stone-900 flex-shrink-0">{money(item.lineTotal)}</p>
                    </li>
                  ))}
                </ul>

                <div className="px-4 sm:px-5 py-4 border-t border-stone-100 bg-stone-50/60 space-y-2">
                  <p className="flex items-start gap-1.5 text-sm text-gray-500"><MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden />{formatAddress(order.address)}</p>
                  <dl className="text-sm text-stone-700 space-y-1">
                    <div className="flex justify-between"><dt>{t("orders.items")}</dt><dd>{money(order.itemsTotal)}</dd></div>
                    <div className="flex justify-between"><dt>{t("orders.fees")}</dt><dd>{money(order.deliveryFee + order.serviceFee)}</dd></div>
                    {order.pointsDiscount > 0 && <div className="flex justify-between"><dt>{t("orders.points", { points: order.pointsUsed })}</dt><dd>−{money(order.pointsDiscount)}</dd></div>}
                    <div className="flex justify-between text-base font-bold text-stone-900 pt-1"><dt>{t("orders.total")}</dt><dd>{money(order.totalAmount)}</dd></div>
                  </dl>
                  <p className="flex items-center gap-1.5 text-sm">
                    <CreditCard className="w-4 h-4 text-gray-500" aria-hidden />
                    <span className="text-gray-500">{order.paymentMethod === "COD" ? t("orders.cod") : t("orders.online")}:</span>
                    {/* A cancelled or rejected order that was never paid owes nothing: not "Pay on delivery" or "Payment failed" */}
                    {["Cancelled", "Rejected"].includes(order.status) && ["Unpaid", "Pending", "Failed"].includes(order.paymentStatus) ? (
                      <span className="font-semibold text-stone-800">{t("orders.pay.nothing")}</span>
                    ) : (
                      <span className={`font-semibold ${order.paymentStatus === "Failed" ? "text-red-700" : order.paymentStatus === "Paid" ? "text-green-700" : "text-stone-800"}`}>
                        {t(`orders.pay.${order.paymentStatus}`)}{order.refundDue > 0 && ` (${money(order.refundDue)})`}
                      </span>
                    )}
                  </p>
                  {order.complaint && <ComplaintStatus complaint={order.complaint} />}
                  {(awaitingPayment || CANCELLABLE.includes(order.status) || (["Delivered", "Cancelled", "Rejected"].includes(order.status) && store)) && (
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      {awaitingPayment && <button onClick={() => payNow(order._id)} className="btn-primary">{t("orders.payAmount", { amount: money(order.totalAmount) })}</button>}
                      {CANCELLABLE.includes(order.status) && <button onClick={() => cancelOrder(order._id)} className="btn-danger">{t("orders.cancel")}</button>}
                      {order.status === "Delivered" && store && <StoreReview storeId={store._id} />}
                      {["Delivered", "Cancelled", "Rejected"].includes(order.status) && store && (
                        <button onClick={() => orderAgain(order, store)} className="btn-secondary"><RotateCcw className="w-4 h-4" aria-hidden />{t("orders.again")}</button>
                      )}
                      {canReport(order) && <ReportProblem order={order} onDone={() => loadPage(1)} />}
                    </div>
                  )}
                </div>
              </article>
            );
          })}

          {hasMore && <button onClick={() => loadPage(page + 1)} className="btn-secondary btn-block">{t("orders.loadMore")}</button>}
        </div>
      )}
    </div>
  );
}

function StoreReview({ storeId }: { storeId: string }) {
  const [rating, setRating] = useState(0);
  const [sent, setSent] = useState(false);
  const t = useT();

  const submit = async (value: number) => {
    setRating(value);
    try {
      await axiosInstance.post("/api/shopkeeper/review", { storeId, rating: value });
      setSent(true);
      toast.success(t("orders.rated"));
    } catch (err) {
      toast.error(getErrorMessage(err, t("orders.rateFailed")));
    }
  };

  return (
    <div className="flex items-center gap-1">
      <span className="text-sm text-gray-500 mr-1">{sent ? t("orders.yourRating") : t("orders.rate")}</span>
      {[1, 2, 3, 4, 5].map(star => (
        <button key={star} onClick={() => submit(star)} aria-label={t("orders.rateStar", { n: star })} className="p-1 rounded-lg hover:bg-amber-50">
          <Star className={`w-6 h-6 ${star <= rating ? "fill-amber-400 text-amber-400" : "text-stone-300"}`} aria-hidden />
        </button>
      ))}
      {sent && <Check className="w-5 h-5 text-green-600 ml-1" aria-label={t("orders.saved")} />}
    </div>
  );
}

// A problem can be reported for 24 hours after delivery, once per order
const canReport = (order: Order) => order.status === "Delivered" && !order.complaint
  && Date.now() - new Date(order.deliveredAt || order.createdAt).getTime() < 24 * 3600_000;

const REASONS: ComplaintReason[] = ["missing", "damaged", "wrong", "quality", "other"];

function ReportProblem({ order, onDone }: { order: Order; onDone: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ComplaintReason>("missing");
  const [note, setNote] = useState("");
  const [refundTo, setRefundTo] = useState(order.address.phone || "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [sending, setSending] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const form = new FormData();
      form.append("orderId", order._id);
      form.append("reason", reason);
      form.append("note", note.trim());
      if (order.paymentMethod === "COD") form.append("refundTo", latinDigits(refundTo.trim()));
      if (photo) form.append("photo", photo);
      const res = await axiosInstance.post("/api/order/complaint", form, { timeout: 60000 });
      toast.success(res.data.message);
      setOpen(false);
      onDone();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="btn-secondary"><MessageSquareWarning className="w-4 h-4" aria-hidden />{t("orders.report")}</button>
      {open && (
        <Modal title={t("orders.report")} description={t("orders.reportHint")} onClose={() => setOpen(false)}>
          <form onSubmit={submit} className="space-y-4">
            <fieldset>
              <legend className="font-semibold text-stone-900 mb-2">{t("orders.reportWhat")}</legend>
              <div className="grid gap-2">
                {REASONS.map(r => (
                  <label key={r} className={`flex items-center gap-3 min-h-11 px-3 rounded-xl border-2 cursor-pointer ${reason === r ? "border-orange-600 bg-orange-50" : "border-stone-200"}`}>
                    <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="w-5 h-5 accent-orange-600" />
                    {t(`orders.reason.${r}`)}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="block">
              <span className="font-semibold text-stone-900">{t("orders.reportNote")}</span>
              <textarea value={note} onChange={e => setNote(e.target.value)} maxLength={500} rows={3} className="input-field mt-1" />
            </label>
            <label className="block">
              <span className="font-semibold text-stone-900">{t("orders.reportPhoto")}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => { const file = e.target.files?.[0]; setPhoto(file ? await shrinkImage(file) : null); }} className="block w-full text-sm mt-1 file:mr-3 file:btn-secondary file:!min-h-10 file:cursor-pointer" />
            </label>
            {order.paymentMethod === "COD" && (
              <label className="block">
                <span className="font-semibold text-stone-900">{t("orders.refundTo")}</span>
                <input type="tel" inputMode="tel" value={refundTo} onChange={e => setRefundTo(e.target.value)} required placeholder="01XXXXXXXXX" className="input-field mt-1" />
              </label>
            )}
            <button type="submit" disabled={sending} className="btn-primary btn-block">{sending ? t("orders.sending") : t("orders.reportSend")}</button>
          </form>
        </Modal>
      )}
    </>
  );
}

function ComplaintStatus({ complaint }: { complaint: NonNullable<Order["complaint"]> }) {
  const money = useMoney();
  const t = useT();
  const done = complaint.status === "Resolved" || complaint.status === "Rejected";
  return (
    <div className={`rounded-xl p-3 text-sm ${done ? "bg-stone-100" : "bg-amber-50 border border-amber-200"}`}>
      <p className="font-semibold text-stone-900">{t("orders.reported", { reason: t(`orders.reason.${complaint.reason}`) })} · {t(`orders.complaint.${complaint.status}`)}</p>
      {complaint.status === "Resolved" && <p className="text-green-700 mt-1">{t("orders.complaintRefund", { amount: money(complaint.refundAmount) })}</p>}
      {complaint.shopReply && <p className="text-stone-700 mt-1">{t("orders.shopSaid")}: {complaint.shopReply}</p>}
      {complaint.adminNote && <p className="text-stone-700 mt-1">{t("orders.khabariSaid")}: {complaint.adminNote}</p>}
      {!done && (
        <a href={`tel:${supportPhone.tel}`} className="inline-flex items-center gap-1.5 mt-2 font-semibold text-orange-700">
          <Phone className="w-4 h-4" aria-hidden />{t("orders.helpline", { phone: supportPhone.display })}
        </a>
      )}
    </div>
  );
}
