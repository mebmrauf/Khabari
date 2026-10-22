"use client";
import Link from "next/link";
import { Store, Star, MapPin, Clock } from "lucide-react";
import SafeImage from "./ui/SafeImage";
import type { Shop } from "../types";

export const ShopStatus = ({ shop }: { shop: Pick<Shop, "isOpen" | "acceptingOrders" | "openTime" | "closeTime"> }) => (
  shop.isOpen
    ? <span className="badge badge-green"><Clock className="w-3.5 h-3.5" aria-hidden />{shop.openTime === shop.closeTime ? "Open 24 hours" : `Open until ${shop.closeTime}`}</span>
    : <span className="badge badge-gray"><Clock className="w-3.5 h-3.5" aria-hidden />{shop.acceptingOrders ? `Closed, opens ${shop.openTime}` : "Not taking orders"}</span>
);

export const Rating = ({ rating, count }: { rating: number; count?: number }) => (
  rating > 0
    ? <span className="inline-flex items-center gap-1 text-sm font-semibold text-stone-700"><Star className="w-4 h-4 fill-amber-400 text-amber-400" aria-hidden />{rating}{count !== undefined && <span className="font-normal text-gray-500">({count})</span>}</span>
    : <span className="text-sm text-gray-500">New shop</span>
);

export default function ShopCard({ shop }: { shop: Shop }) {
  return (
    <Link href={`/shop/${shop._id}`} className="card flex flex-col">
      <SafeImage src={shop.photos?.[0]} alt="" className="h-36 w-full object-cover" fallbackIcon={Store} />
      <div className="p-4 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-bold text-lg text-stone-900 leading-snug">{shop.storeName}</h3>
          <Rating rating={shop.rating} count={shop.reviewCount} />
        </div>
        <p className="flex items-center gap-1.5 text-sm text-gray-500">
          <MapPin className="w-4 h-4 flex-shrink-0" aria-hidden />
          <span className="truncate">{[shop.address.area, shop.address.city].filter(Boolean).join(", ")}{shop.distanceKm !== undefined ? ` · ${shop.distanceKm} km away` : ""}</span>
        </p>
        <div className="flex flex-wrap items-center gap-2 mt-auto pt-1">
          <ShopStatus shop={shop} />
          <span className="text-sm text-gray-500">Delivery ৳{shop.deliveryFee}{shop.minOrder ? ` · Min ৳${shop.minOrder}` : ""}</span>
        </div>
      </div>
    </Link>
  );
}
