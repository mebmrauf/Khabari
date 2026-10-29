"use client";
import { translateText } from "../../../../shared/messages.mjs";
import { useLang } from "../../i18n";
import { useState, useEffect, useContext, useCallback } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useT, useTranslatorRef, type TranslationKey } from "../../i18n";
import { Clock, Star, WifiOff } from "lucide-react";
import EmptyState from "../../components/ui/EmptyState";
import OverviewTab from "../../components/shop/OverviewTab";
import OrdersTab from "../../components/shop/OrdersTab";
import InventoryTab from "../../components/shop/InventoryTab";
import RidersTab from "../../components/shop/RidersTab";
import CashTab from "../../components/shop/CashTab";
import KhataTab from "../../components/shop/KhataTab";
import SettingsTab from "../../components/shop/SettingsTab";
import type { MyShop } from "../../components/shop/types";

const TABS: { id: string; key: TranslationKey }[] = [
  { id: "overview", key: "shop.tab.overview" },
  { id: "orders", key: "shop.tab.orders" },
  { id: "inventory", key: "shop.tab.inventory" },
  { id: "riders", key: "shop.tab.riders" },
  { id: "cash", key: "shop.tab.cash" },
  { id: "khata", key: "shop.tab.khata" },
  { id: "settings", key: "shop.tab.settings" },
];

export default function ShopDashboard() {
  const { role, authLoading, socket, liveVersion } = useContext(ShopContext)!;
  const t = useT();
  const lang = useLang();
  const translateRef = useTranslatorRef();
  const [store, setStore] = useState<MyShop | null>(null);
  const [tab, setTab] = useState("overview");
  const [newOrders, setNewOrders] = useState(0);
  // Shown instead of an endless loading skeleton when the shop couldn't be loaded
  const [loadFailed, setLoadFailed] = useState(false);

  const loadStore = useCallback(async () => {
    setLoadFailed(false);
    try {
      const res = await axiosInstance.get("/api/shopkeeper/store");
      setStore(res.data.store);
    } catch (err) {
      setLoadFailed(true);
      toast.error(getErrorMessage(err, translateRef.current("shop.loadFailed")));
    }
  }, [translateRef]);

  useEffect(() => {
    if (!authLoading && role === "shopkeeper") {
      queueMicrotask(() => {
        loadStore();
      });
    }
  }, [authLoading, role, loadStore]);

  // New orders arrive live
  useEffect(() => {
    if (!socket) return;
    const onOrder = () => {
      setNewOrders(n => n + 1);
      toast.info(translateRef.current("shop.newOrder"));
    };
    socket.on("shopOrder", onOrder);
    return () => {
      socket.off("shopOrder", onOrder);
    };
  }, [socket, translateRef]);

  const toggleAccepting = async () => {
    if (!store) return;
    try {
      await axiosInstance.put("/api/shopkeeper/store", { acceptingOrders: !store.acceptingOrders });
      loadStore();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (authLoading) return <div className="page"><div className="skeleton h-40 rounded-2xl" /></div>;
  if (role !== "shopkeeper") {
    return (
      <div className="page page-narrow text-center space-y-4">
        <p>{t("shop.onlyPartners")}</p>
        <Link href="/partner" className="btn-primary">{t("shop.applyPartner")}</Link>
      </div>
    );
  }
  if (!store && loadFailed) {
    return (
      <div className="page">
        <EmptyState icon={WifiOff} title={t("shop.loadFailed")} description={t("common.checkConnection")}
          action={<button onClick={loadStore} className="btn-primary">{t("common.retry")}</button>} />
      </div>
    );
  }
  if (!store) return <div className="page"><div className="skeleton h-40 rounded-2xl" /></div>;

  const statusLabel = !store.acceptingOrders ? t("shop.paused") : store.isOpen ? t("shop.open") : t("shop.closed");

  return (
    <div className="page">
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">{store.storeName}</h1>
          <p className="flex items-center gap-1.5 text-gray-500"><Clock className="w-4 h-4" aria-hidden />{store.openTime === store.closeTime ? t("shopCard.open24") : `${store.openTime}–${store.closeTime}`}{store.rating > 0 && <><Star className="w-4 h-4 ml-2 fill-amber-400 text-amber-400" aria-hidden />{store.rating}</>}</p>
        </div>
        <div className="flex items-center gap-2">
          {store.status !== "Active" && <span className="badge badge-red">{translateText(store.status, lang)}</span>}
          <span className={`badge ${store.isOpen ? "badge-green" : "badge-gray"}`}>{statusLabel}</span>
          <button onClick={toggleAccepting} className="btn-secondary btn-sm">
            {store.acceptingOrders ? t("shop.pause") : t("shop.resume")}
          </button>
        </div>
      </div>

      <div className="flex gap-2 mb-6 overflow-x-auto scroll-chips pb-1 -mx-4 px-4 sm:mx-0 sm:px-0" role="tablist">
        {TABS.map(({ id, key }) => (
          <button
            key={id}
            onClick={() => { setTab(id); if (id === "orders") setNewOrders(0); }}
            role="tab"
            aria-selected={tab === id}
            className={`relative btn-sm whitespace-nowrap rounded-full border px-4 font-semibold ${tab === id ? "bg-orange-600 border-orange-600 text-white" : "bg-white border-stone-300 text-stone-700 hover:border-orange-300"}`}
          >
            {t(key)}
            {id === "orders" && newOrders > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center">{newOrders}</span>}
          </button>
        ))}
      </div>

      {tab === "overview" && <OverviewTab onOpenOrders={() => setTab("orders")} />}
      {tab === "orders" && <OrdersTab store={store} refreshKey={newOrders + liveVersion} />}
      {tab === "inventory" && <InventoryTab store={store} onChange={loadStore} />}
      {tab === "riders" && <RidersTab store={store} onChange={loadStore} />}
      {tab === "cash" && <CashTab />}
      {tab === "khata" && <KhataTab />}
      {tab === "settings" && <SettingsTab store={store} onChange={loadStore} />}
    </div>
  );
}
