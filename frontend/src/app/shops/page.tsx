"use client";
import { useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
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

// The nearest shop isn't always the best one: let people sort by what matters to them
const SORTS = {
  nearest: (a: Shop, b: Shop) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0),
  rating: (a: Shop, b: Shop) => (b.rating || 0) - (a.rating || 0) || (b.reviewCount || 0) - (a.reviewCount || 0),
  fee: (a: Shop, b: Shop) => a.deliveryFee - b.deliveryFee || (a.minOrder || 0) - (b.minOrder || 0),
  // Shops without enough deliveries to know their time go last
  fastest: (a: Shop, b: Shop) => (a.usualDeliveryMinutes ?? Infinity) - (b.usualDeliveryMinutes ?? Infinity),
} as const;
type Sort = keyof typeof SORTS;

export default function Shops() {
  const { deliveryLocation, locationLabel, authLoading } = useContext(ShopContext)!;
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [locationOpen, setLocationOpen] = useState(false);
  const [sort, setSort] = useState<Sort>("nearest");
  const sorted = useMemo(() => [...shops].sort(SORTS[sort]), [shops, sort]);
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
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <p className="text-sm text-gray-500">{t(shops.length === 1 ? "shops.count.one" : "shops.count.other", { count: shops.length })}</p>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-gray-500">{t("shops.sortBy")}</span>
              <select value={sort} onChange={e => setSort(e.target.value as Sort)} className="input-field !w-auto !min-h-10 !py-1.5">
                {(Object.keys(SORTS) as Sort[]).map(s => <option key={s} value={s}>{t(`shops.sort.${s}`)}</option>)}
              </select>
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {sorted.map(shop => <ShopCard key={shop._id} shop={shop} />)}
          </div>
          <p className="text-sm text-gray-500 mt-5">{t("shops.bestDealHint")} <Link href="/grocery-list" className="font-semibold text-orange-700 hover:underline">{t("shops.bestDealLink")}</Link></p>
        </>
      )}

      {locationOpen && <LocationModal onClose={() => setLocationOpen(false)} />}
    </div>
  );
}
