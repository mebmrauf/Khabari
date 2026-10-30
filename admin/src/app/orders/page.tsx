"use client";
import { useT, useLocale } from "../../i18n";

import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axiosInstance from "../../utils/axiosInstance";
import { toast } from "react-toastify";
import { getErrorMessage, shortId } from "../../utils/errors";
import { ORDER_STATUSES, PAYMENT_STATUSES, formatAddress, money, type Order } from "../../types";
import { useDialog } from "../../components/ui/DialogProvider";
import { Store } from "lucide-react";

const PAGE_SIZE = 20;

export default function Orders() {
  const t = useT();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const dialog = useDialog();
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  const filters = { status: statusFilter || undefined, paymentStatus: paymentFilter || undefined, q: query || undefined };

  // The export needs the admin's login, so it's fetched here and handed to the browser as a file
  const exportCsv = async () => {
    setExporting(true);
    try {
      const res = await axiosInstance.get("/api/admin/orders/export", { params: filters, responseType: "blob", timeout: 120000 });
      const url = URL.createObjectURL(res.data);
      const link = Object.assign(document.createElement("a"), { href: url, download: `khabari-orders-${new Date().toISOString().slice(0, 10)}.csv` });
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["adminOrders", page, statusFilter, paymentFilter, query],
    queryFn: async () => {
      const response = await axiosInstance.get("/api/admin/orders", { params: { page, limit: PAGE_SIZE, ...filters } });
      return response.data as { orders: Order[]; pagination: { pages: number; total: number } };
    },
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["adminOrders"] });
    queryClient.invalidateQueries({ queryKey: ["dashboardStats"] });
  };

  const statusMutation = useMutation({
    mutationFn: async (body: { orderId: string; status: "Cancelled" | "Delivered"; reason: string }) => (await axiosInstance.put("/api/admin/order/status", body)).data,
    onSuccess: (data) => { toast.success(data.message); invalidate(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const refundMutation = useMutation({
    mutationFn: async (orderId: string) => (await axiosInstance.put("/api/admin/order/refunded", { orderId })).data,
    onSuccess: (data) => { toast.success(data.message); invalidate(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // Support actions only; the shop moves orders through the normal steps
  const supportAction = async (order: Order, status: "Cancelled" | "Delivered") => {
    const reason = await dialog.prompt({
      title: t(status === "Cancelled" ? "Cancel this order?" : "Close as delivered?"),
      label: t(status === "Cancelled" ? "Reason (sent to the customer; any payment is refunded)" : "Reason (for example, the customer lost the delivery code)"),
      required: true, multiline: true,
      confirmLabel: t(status === "Cancelled" ? "Cancel order" : "Close as delivered"),
    });
    if (reason?.trim()) statusMutation.mutate({ orderId: order._id, status, reason: reason.trim() });
  };

  if (isLoading) return <p className="p-8 text-gray-500 font-medium"> {t("Loading Orders...")} </p>;
  if (isError) return <p className="p-8 text-red-500 font-medium"> {t("Error:")} {getErrorMessage(error)}</p>;

  const orders = data?.orders || [];
  const pages = data?.pagination.pages || 1;

  return (
    <div className="animate-fade-in w-full">
      <div className="space-y-3 mb-6">
        <h1 className="text-2xl font-bold text-gray-800 tracking-tight"> {t("Orders")} <span className="text-gray-500 text-lg">({data?.pagination.total || 0})</span></h1>
        <div className="flex flex-wrap gap-2">
          <input value={search} onChange={e => setSearch(e.target.value)} aria-label={t("Search orders")} placeholder={t("Order ID, customer email or phone, shop")} className="input-field sm:max-w-sm" />
          <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }} className="p-2 text-sm font-semibold bg-white border border-slate-200 rounded-lg">
            <option value=""> {t("All statuses")} </option>
            {ORDER_STATUSES.map(s => <option key={s} value={s}>{t(s)}</option>)}
          </select>
          <select value={paymentFilter} onChange={e => { setPaymentFilter(e.target.value); setPage(1); }} className="p-2 text-sm font-semibold bg-white border border-slate-200 rounded-lg">
            <option value=""> {t("All payments")} </option>
            {PAYMENT_STATUSES.map(s => <option key={s} value={s}>{t(s)}</option>)}
          </select>
          <button onClick={exportCsv} disabled={exporting} className="px-3 py-2 text-sm font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50">
            {t(exporting ? "Exporting..." : "Export CSV")}
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {orders.map((order) => (
          <div key={order._id} className={`glass p-5 flex flex-col md:flex-row justify-between items-start gap-6 ${order.refundDue > 0 ? "ring-2 ring-red-200" : ""}`}>
            <div className="min-w-0 w-full space-y-1 text-sm text-gray-600 [overflow-wrap:anywhere]">
              <p className="font-semibold text-gray-800">
                <span className="font-mono">{shortId(order._id)}</span> · <Store className="inline w-4 h-4 text-gray-500 -mt-0.5" aria-hidden /> {order.store?.storeName || t("Deleted shop")}
                <span className="ml-2 text-xs text-gray-500">{new Date(order.createdAt).toLocaleString(locale)}</span>
              </p>
              <p><b className="text-gray-800">{order.address.fullName}</b> · {order.address.phone} {order.user?.email ? `· ${order.user.email}` : ""}</p>
              <p>{formatAddress(order.address)}</p>
              <p className="text-gray-500"> {t("Rider:")} {order.rider?.name || t("shopkeeper / not assigned")}</p>
              {order.shopNote && <p className="text-gray-500"> {t("Shop note:")} {order.shopNote}</p>}
              <details>
                <summary className="cursor-pointer text-orange-600 font-semibold">{order.items.length}  {t("item(s) · history")} </summary>
                <ul className="mt-2 space-y-0.5">
                  {order.items.map((item, i) => (
                    <li key={i} className={item.unavailable ? "line-through text-gray-500" : ""}>{item.nameBn && locale.startsWith("bn") ? item.nameBn : item.name} · {item.quantity} {t(item.unit)} × {money(item.price)} = {money(item.lineTotal)}</li>
                  ))}
                </ul>
                <ul className="mt-2 text-xs text-gray-500 space-y-0.5">
                  {order.statusHistory.map((h, i) => <li key={i}>{new Date(h.at).toLocaleString(locale)} · {t(h.status)}{h.note ? ` — ${h.note}` : ""}</li>)}
                </ul>
              </details>
            </div>

            <div className="flex flex-col items-start md:items-end gap-2 w-full md:w-auto flex-shrink-0 [overflow-wrap:anywhere]">
              <p className="font-bold text-2xl text-gray-800">{money(order.totalAmount)}</p>
              <p className="text-xs text-gray-500">
                {order.paymentMethod === "COD" ? t("Cash") : t("Online")} · <b>{t(order.paymentStatus)}</b>
                {order.transactionId ? <span className="block font-mono text-[10px]">{order.transactionId}</span> : null}
                {order.refundRef ? <span className="block font-mono text-[10px] text-green-700 font-semibold">{t("Refund Ref:")} {order.refundRef}</span> : null}
              </p>
              {order.refundDue > 0 && (
                <div className="md:text-right">
                  <p className="text-sm font-bold text-red-600"> {t("Refund due:")} {money(order.refundDue)}</p>
                  {order.refundRemarks && <p className="text-xs text-gray-600 max-w-64 mt-0.5">{order.refundRemarks}</p>}
                  <button
                    disabled={refundMutation.isPending}
                    onClick={async () => { if (await dialog.confirm({ title: t("Process refund?"), message: order.paymentMethod === "Online"
                      ? t(`Initiate gateway refund of ${money(order.refundDue)} via SSLCommerz. The customer will be notified.`)
                      // Cash orders have nothing to refund through the gateway: the admin sends it and records it here
                      : t(`Send ${money(order.refundDue)} to the customer by bKash or Nagad first (the number is in the refund note), then record it here. The customer will be notified.`), confirmLabel: t("Yes, refund") })) refundMutation.mutate(order._id); }}
                    className="mt-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors disabled:opacity-50"
                  >
                     {t("Process refund")} </button>
                </div>
              )}
              {!["Delivered", "Cancelled", "Rejected"].includes(order.status) && (
                <div className="flex flex-wrap gap-2">
                  <button disabled={statusMutation.isPending} onClick={() => supportAction(order, "Cancelled")} className="px-3 py-2 rounded-lg text-sm font-semibold border border-red-200 text-red-700 bg-white disabled:opacity-50">{t("Cancel order")}</button>
                  {order.status === "Out for Delivery" && (
                    <button disabled={statusMutation.isPending} onClick={() => supportAction(order, "Delivered")} className="px-3 py-2 rounded-lg text-sm font-semibold border border-slate-200 bg-white disabled:opacity-50">{t("Close as delivered")}</button>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}

        {orders.length === 0 && <div className="glass p-12 text-center text-gray-500"> {t("No orders found.")} </div>}

        {pages > 1 && (
          <div className="flex items-center justify-center gap-4 mt-4">
            <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40"> {t("← Prev")} </button>
            <span className="text-sm text-gray-500"> {t(`Page ${page} of ${pages}`)}</span>
            <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40"> {t("Next →")} </button>
          </div>
        )}
      </div>
    </div>
  );
}
