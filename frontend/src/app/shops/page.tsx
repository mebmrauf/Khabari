"use client";
import { useContext, useEffect, useState } from "react";
import { MapPin, Store } from "lucide-react";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import ShopCard from "../../components/ShopCard";
import LocationModal from "../../components/LocationModal";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import type { Shop } from "../../types";
import { useT, useTranslatorRef } from "../../i18n";

export default function Shops() {
  const { deliveryLocation, locationLabel, authLoading } = useContext(ShopContext)!;
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [locationOpen, setLocationOpen] = useState(false);
  const t = useT();
  const translateRef = useTranslatorRef();

  useEffect(() => {
    if (authLoading) return;
    if (!deliveryLocation) {
      queueMicrotask(() => setLoading(false));
      return;
    }
    queueMicrotask(() => setLoading(true));
    axiosInstance.get("/api/stores/nearby", { params: deliveryLocation })
      .then(res => { setShops(res.data.stores); setError(""); })
      .catch(err => setError(getErrorMessage(err, translateRef.current("shops.loadFailed"))))
      .finally(() => setLoading(false));
  }, [deliveryLocation, authLoading, translateRef]);

  return (
    <div className="page">
      <PageHeader
        eyebrow={t("shops.eyebrow")}
        title={t("shops.title")}
        description={deliveryLocation
          ? <>{t("shops.deliveringTo", { place: locationLabel })} <button onClick={() => setLocationOpen(true)} className="font-semibold text-orange-700 underline-offset-2 hover:underline">{t("shops.change")}</button></>
          : t("shops.choose")}
      />

      {!deliveryLocation && !loading ? (
        <EmptyState
          icon={MapPin}
          title={t("shops.setTitle")}
          description={t("shops.setText")}
          action={<button onClick={() => setLocationOpen(true)} className="btn-primary">{t("shops.setButton")}</button>}
        />
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">{[0, 1, 2].map(i => <div key={i} className="skeleton h-64 rounded-2xl" />)}</div>
      ) : error ? (
        <p className="text-red-700">{error}</p>
      ) : shops.length === 0 ? (
        <EmptyState
          icon={Store}
          title={t("shops.noneTitle")}
          description={t("shops.noneText")}
        />
      ) : (
        <>
          <p className="text-sm text-gray-500 mb-4">{t(shops.length === 1 ? "shops.count.one" : "shops.count.other", { count: shops.length })}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {shops.map(shop => <ShopCard key={shop._id} shop={shop} />)}
          </div>
        </>
      )}

      {locationOpen && <LocationModal onClose={() => setLocationOpen(false)} />}
    </div>
  );
}
