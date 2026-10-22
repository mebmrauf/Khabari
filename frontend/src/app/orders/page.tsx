"use client";
import { useContext, useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { Package, Store, MapPin, Radio, Star, Check, Bike, CreditCard, X } from "lucide-react";
import EmptyState from "../../components/ui/EmptyState";
import PageHeader from "../../components/ui/PageHeader";
import SafeImage from "../../components/ui/SafeImage";
import { useDialog } from "../../components/ui/DialogProvider";
import { formatAddress, formatQuantity, money, shortId } from "../../utils/format";
import type { Order, OrderStatus, PaymentStatus } from "../../types";

const MapComponent = dynamic(() => import("../../components/MapComponent"), { ssr: false });

const STATUS_BADGE: Record<OrderStatus, string> = {
  Pending: "badge-yellow",
  Accepted: "badge-blue",
  Preparing: "badge-blue",
  "Out for Delivery": "badge-orange",
  Delivered: "badge-green",
  Cancelled: "badge-red",
  Rejected: "badge-red",
};

const STEP_LABELS: Record<string, string> = { Pending: "Placed", Accepted: "Accepted", Preparing: "Preparing", "Out for Delivery": "On the way", Delivered: "Delivered" };

// Labelled progress tracker: Placed > Accepted > Preparing > On the way > Delivered
const ProgressSteps = ({ status }: { status: OrderStatus }) => {
  const current = PROGRESS.indexOf(status);
  return (
    <ol className="grid grid-cols-5 gap-1.5 sm:gap-2" aria-label={`Order progress: ${status}`}>
      {PROGRESS.map((step, i) => {
        const done = i <= current;
        return (
          <li key={step} className="flex flex-col items-center text-center gap-1.5">
            <span className={`w-full h-1.5 rounded-full ${done ? "bg-orange-600" : "bg-stone-200"}`} />
            <span className={`text-[11px] sm:text-xs leading-tight break-words ${i === current ? "font-bold text-stone-900" : done ? "text-stone-700" : "text-gray-400"}`}>{STEP_LABELS[step]}</span>
          </li>
        );
      })}
    </ol>
  );
};

const PAYMENT_LABEL: Record<PaymentStatus, string> = {
  Unpaid: "Pay on delivery",
  Pending: "Waiting for payment",
  Paid: "Paid",
  Failed: "Payment failed",
  "Refund Due": "Refund on the way",
  Refunded: "Refunded",
};

const PROGRESS: OrderStatus[] = ["Pending", "Accepted", "Preparing", "Out for Delivery", "Delivered"];
const CANCELLABLE: OrderStatus[] = ["Pending", "Accepted"];
const PAGE_SIZE = 10;

export default function Orders() {
  const { token, authLoading, navigate, socket } = useContext(ShopContext)!;
  const dialog = useDialog();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [driverLocations, setDriverLocations] = useState<Record<string, { lat: number, lng: number }>>({});
  const [trackingOpen, setTrackingOpen] = useState<Record<string, boolean>>({});

  const loadPage = useCallback(async (pageToLoad: number) => {
    try {
      const res = await axiosInstance.get("/api/order/my", { params: { page: pageToLoad, limit: PAGE_SIZE } });
      setOrders(prev => pageToLoad === 1 ? res.data.orders : [...prev, ...res.data.orders]);
      setHasMore(pageToLoad < res.data.pagination.pages);
      setPage(pageToLoad);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to load orders"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!token) { navigate.push("/login"); return; }
    loadPage(1);
  }, [token, authLoading, navigate, loadPage]);

  // Coming back from SSLCommerz
  useEffect(() => {
    const result = new URLSearchParams(window.location.search).get("payment");
    if (!result) return;
    if (result === "success") toast.success("Payment successful! The shop has your order.");
    else if (result === "cancelled") toast.info("Payment cancelled. You can pay again or cancel the order.");
    else toast.error("Payment didn't go through. You can try again from your order.");
    window.history.replaceState(null, "", "/orders");
  }, []);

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
    if (!await dialog.confirm({ title: "Cancel this order?", message: "The shop will be told. If you paid online, the money will be refunded.", confirmLabel: "Cancel order", cancelLabel: "Keep order", danger: true })) return;
    try {
      const res = await axiosInstance.post("/api/order/cancel", { orderId });
      toast.success(res.data.message);
      loadPage(1);
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to cancel order"));
    }
  };

  const payNow = async (orderId: string) => {
    try {
      const res = await axiosInstance.post("/api/payment/init", { orderId });
      window.location.assign(res.data.url);
    } catch (err) {
      toast.error(getErrorMessage(err, "Couldn't start the payment"));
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
      <PageHeader title="My orders" description="Track deliveries, pay for online orders and rate your shops." />

      {orders.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No orders yet"
          description="When you place an order, you can follow it here."
          action={<Link href="/shops" className="btn-primary"><Store className="w-5 h-5" aria-hidden />Find shops near you</Link>}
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
                      : <p className="font-bold">Shop</p>}
                    <p className="text-sm text-gray-500 mt-0.5">Order {shortId(order._id)} · {new Date(order.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
                  </div>
                  <span className={`badge ${STATUS_BADGE[order.status]}`}>{order.status === "Out for Delivery" ? "On the way" : order.status}</span>
                </div>

                {stepIndex >= 0 && (
                  <div className="px-4 sm:px-5 pt-4 space-y-3">
                    <ProgressSteps status={order.status} />
                    <p className="text-sm text-stone-700">
                      {order.status === "Pending" ? (awaitingPayment ? "Waiting for your payment." : "Waiting for the shop to accept your order.") : null}
                      {order.rider && (
                        <span className="inline-flex items-center gap-1.5"><Bike className="w-4 h-4 text-orange-600" aria-hidden />Rider: <b>{order.rider.name}</b>{order.rider.phone && <> · <a href={`tel:${order.rider.phone}`} className="text-orange-700 font-semibold">{order.rider.phone}</a></>}</span>
                      )}
                    </p>
                    {order.status === "Out for Delivery" && (
                      <button onClick={() => setTrackingOpen(prev => ({ ...prev, [order._id]: !prev[order._id] }))} className="btn-secondary btn-sm">
                        {trackingOpen[order._id] ? <><X className="w-4 h-4" aria-hidden />Hide map</> : <><Radio className="w-4 h-4" aria-hidden />Track rider live</>}
                      </button>
                    )}
                  </div>
                )}

                {order.shopNote && (
                  <p className="mx-4 sm:mx-5 mt-3 text-sm bg-stone-50 border border-stone-200 text-stone-700 rounded-xl px-3 py-2">Note from the shop: {order.shopNote}</p>
                )}

                {trackingOpen[order._id] && order.status === "Out for Delivery" && (
                  <div className="px-4 sm:px-5 pt-3">
                    {driverLocations[order._id] ? (
                      <MapComponent lat={driverLocations[order._id].lat} lng={driverLocations[order._id].lng} />
                    ) : (
                      <div className="w-full h-32 bg-stone-50 rounded-2xl flex items-center justify-center border border-stone-200">
                        <p className="text-sm text-gray-500 animate-pulse">Waiting for the rider&apos;s location...</p>
                      </div>
                    )}
                  </div>
                )}

                <ul className="divide-y divide-stone-100 mt-2">
                  {order.items.map((item, j) => (
                    <li key={j} className={`flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3 ${item.unavailable ? "opacity-60" : ""}`}>
                      <SafeImage src={item.image} className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className={`font-semibold text-stone-900 truncate ${item.unavailable ? "line-through" : ""}`}>{item.name}</p>
                        <p className="text-sm text-gray-500">{formatQuantity(item.quantity, item.unit)} × {money(item.price)}{item.unavailable ? " · not available, not charged" : ""}</p>
                      </div>
                      <p className="font-semibold text-stone-900 flex-shrink-0">{money(item.lineTotal)}</p>
                    </li>
                  ))}
                </ul>

                <div className="px-4 sm:px-5 py-4 border-t border-stone-100 bg-stone-50/60 space-y-2">
                  <p className="flex items-start gap-1.5 text-sm text-gray-500"><MapPin className="w-4 h-4 mt-0.5 flex-shrink-0" aria-hidden />{formatAddress(order.address)}</p>
                  <dl className="text-sm text-stone-700 space-y-1">
                    <div className="flex justify-between"><dt>Items</dt><dd>{money(order.itemsTotal)}</dd></div>
                    <div className="flex justify-between"><dt>Delivery and service</dt><dd>{money(order.deliveryFee + order.serviceFee)}</dd></div>
                    {order.pointsDiscount > 0 && <div className="flex justify-between"><dt>Points ({order.pointsUsed})</dt><dd>−{money(order.pointsDiscount)}</dd></div>}
                    <div className="flex justify-between text-base font-bold text-stone-900 pt-1"><dt>Total</dt><dd>{money(order.totalAmount)}</dd></div>
                  </dl>
                  <p className="flex items-center gap-1.5 text-sm">
                    <CreditCard className="w-4 h-4 text-gray-500" aria-hidden />
                    <span className="text-gray-500">{order.paymentMethod === "COD" ? "Cash on delivery" : "Online payment"}:</span>
                    <span className={`font-semibold ${order.paymentStatus === "Failed" ? "text-red-700" : order.paymentStatus === "Paid" ? "text-green-700" : "text-stone-800"}`}>
                      {PAYMENT_LABEL[order.paymentStatus]}{order.refundDue > 0 && ` (${money(order.refundDue)})`}
                    </span>
                  </p>
                  {(awaitingPayment || CANCELLABLE.includes(order.status) || (order.status === "Delivered" && store)) && (
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      {awaitingPayment && <button onClick={() => payNow(order._id)} className="btn-primary">Pay {money(order.totalAmount)}</button>}
                      {CANCELLABLE.includes(order.status) && <button onClick={() => cancelOrder(order._id)} className="btn-danger">Cancel order</button>}
                      {order.status === "Delivered" && store && <StoreReview storeId={store._id} />}
                    </div>
                  )}
                </div>
              </article>
            );
          })}

          {hasMore && <button onClick={() => loadPage(page + 1)} className="btn-secondary btn-block">Load more orders</button>}
        </div>
      )}
    </div>
  );
}

function StoreReview({ storeId }: { storeId: string }) {
  const [rating, setRating] = useState(0);
  const [sent, setSent] = useState(false);

  const submit = async (value: number) => {
    setRating(value);
    try {
      await axiosInstance.post("/api/shopkeeper/review", { storeId, rating: value });
      setSent(true);
      toast.success("Thanks for rating this shop!");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to save rating"));
    }
  };

  return (
    <div className="flex items-center gap-1">
      <span className="text-sm text-gray-500 mr-1">{sent ? "Your rating:" : "Rate this shop:"}</span>
      {[1, 2, 3, 4, 5].map(star => (
        <button key={star} onClick={() => submit(star)} aria-label={`Rate ${star} out of 5`} className="p-1 rounded-lg hover:bg-amber-50">
          <Star className={`w-6 h-6 ${star <= rating ? "fill-amber-400 text-amber-400" : "text-stone-300"}`} aria-hidden />
        </button>
      ))}
      {sent && <Check className="w-5 h-5 text-green-600 ml-1" aria-label="Saved" />}
    </div>
  );
}
