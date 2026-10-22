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

export default function Shops() {
  const { deliveryLocation, locationLabel, authLoading } = useContext(ShopContext)!;
  const [shops, setShops] = useState<Shop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [locationOpen, setLocationOpen] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!deliveryLocation) {
      setLoading(false);
      return;
    }
    setLoading(true);
    axiosInstance.get("/api/stores/nearby", { params: deliveryLocation })
      .then(res => { setShops(res.data.stores); setError(""); })
      .catch(err => setError(getErrorMessage(err, "Couldn't load shops")))
      .finally(() => setLoading(false));
  }, [deliveryLocation, authLoading]);

  return (
    <div className="page">
      <PageHeader
        eyebrow="Neighbourhood shops"
        title="Shops near you"
        description={deliveryLocation
          ? <>Delivering to <b className="text-stone-800">{locationLabel}</b>. <button onClick={() => setLocationOpen(true)} className="font-semibold text-orange-700 underline-offset-2 hover:underline">Change</button></>
          : "Choose where you want your order delivered."}
      />

      {!deliveryLocation && !loading ? (
        <EmptyState
          icon={MapPin}
          title="Where should we deliver?"
          description="Set your location to see the shops that deliver to you."
          action={<button onClick={() => setLocationOpen(true)} className="btn-primary">Set delivery location</button>}
        />
      ) : loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">{[0, 1, 2].map(i => <div key={i} className="skeleton h-64 rounded-2xl" />)}</div>
      ) : error ? (
        <p className="text-red-700">{error}</p>
      ) : shops.length === 0 ? (
        <EmptyState
          icon={Store}
          title="No partner shops deliver here yet"
          description="We're adding neighbourhood shops every week. Know a good one? Tell them to join as a partner."
        />
      ) : (
        <>
          <p className="text-sm text-gray-500 mb-4">{shops.length} {shops.length === 1 ? "shop delivers" : "shops deliver"} to you, nearest first</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {shops.map(shop => <ShopCard key={shop._id} shop={shop} />)}
          </div>
        </>
      )}

      {locationOpen && <LocationModal onClose={() => setLocationOpen(false)} />}
    </div>
  );
}
