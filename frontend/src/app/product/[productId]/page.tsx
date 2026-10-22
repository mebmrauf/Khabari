"use client";
import { useContext, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ShopContext } from "../../../context/ShopContext";
import RelatedProducts from "../../../components/RelatedProducts";
import QuantityInput from "../../../components/QuantityInput";
import LocationModal from "../../../components/LocationModal";
import { ShopStatus } from "../../../components/ShopCard";
import axiosInstance from "../../../utils/axiosInstance";
import { defaultQuantity, money } from "../../../utils/format";
import SafeImage from "../../../components/ui/SafeImage";
import EmptyState from "../../../components/ui/EmptyState";
import { MapPin, PackageSearch, Store, Plus } from "lucide-react";
import type { Product, Shop } from "../../../types";

type Offer = Shop & { price: number; inStock: boolean };

export default function ProductPage() {
  const { productId } = useParams<{ productId: string }>();
  const { products, isLoading, addToCart, deliveryLocation } = useContext(ShopContext)!;
  const [product, setProduct] = useState<Product | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [selectedImage, setSelectedImage] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [locationOpen, setLocationOpen] = useState(false);

  useEffect(() => {
    const show = (found: Product) => {
      setProduct(found);
      setSelectedImage(found.image?.[0] || "");
      setQuantity(defaultQuantity(found.unit));
    };
    const found = products.find(p => p._id === productId);
    if (found) return show(found);
    if (isLoading) return;
    axiosInstance.get(`/api/product/${productId}`)
      .then(res => show(res.data.product))
      .catch(() => setNotFound(true));
  }, [productId, products, isLoading]);

  // Prices at the shops that deliver to the user
  useEffect(() => {
    if (!deliveryLocation) return;
    axiosInstance.get(`/api/product/${productId}/offers`, { params: deliveryLocation })
      .then(res => setOffers(res.data.offers))
      .catch(() => setOffers([]));
  }, [productId, deliveryLocation]);

  if (notFound) {
    return <div className="page page-narrow"><EmptyState icon={PackageSearch} title="Product not found" description="It may have been removed from the catalogue." action={<Link href="/collection" className="btn-primary">Browse products</Link>} /></div>;
  }

  if (!product) {
    return (
      <div className="page">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <div className="skeleton aspect-square rounded-3xl" />
          <div className="skeleton h-48 rounded-xl" />
        </div>
      </div>
    );
  }

  const images: string[] = product.image || [];

  return (
    <div className="page">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10">
        <div className="flex gap-4">
          {images.length > 1 && (
            <div className="flex flex-col gap-3 w-20">
              {images.map((img, i) => (
                <button key={i} onClick={() => setSelectedImage(img)} aria-label={`Show photo ${i + 1}`} className={`w-20 h-20 rounded-xl overflow-hidden border-2 ${selectedImage === img ? "border-orange-600" : "border-stone-200"}`}>
                  <SafeImage src={img} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
          <div className="flex-1 rounded-2xl overflow-hidden bg-stone-100 border border-stone-200 aspect-square sm:max-h-[520px]">
            <SafeImage src={selectedImage} alt={product.name} className="w-full h-full object-cover" />
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <div>
            {product.bestseller && <span className="badge badge-orange mb-2">Popular</span>}
            <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 leading-tight">{product.name}</h1>
            {product.nameBn && <p className="text-lg text-gray-500">{product.nameBn}</p>}
            <p className="mt-2 text-gray-500">Typical price <b className="text-stone-900 text-lg">{money(product.price)}</b> per {product.unit}</p>
          </div>
          <p className="text-stone-700">{product.description}</p>

          <div className="panel p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="text-lg font-bold text-stone-900">Buy from a shop near you</h2>
              <QuantityInput value={quantity} unit={product.unit} label={product.name} onChange={setQuantity} />
            </div>

            {!deliveryLocation ? (
              <div className="text-center py-4">
                <p className="text-gray-500 mb-3">Set your delivery location to compare prices at nearby shops.</p>
                <button onClick={() => setLocationOpen(true)} className="btn-primary"><MapPin className="w-5 h-5" aria-hidden />Set delivery location</button>
              </div>
            ) : offers === null ? (
              <div className="skeleton h-20 rounded-xl" />
            ) : offers.length === 0 ? (
              <p className="text-gray-500">No nearby shop sells this yet. <Link href="/shops" className="text-orange-700 font-semibold hover:underline">Browse shops</Link></p>
            ) : (
              <ul className="divide-y divide-stone-100 -my-2">
                {offers.map((offer, i) => (
                  <li key={offer._id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <Link href={`/shop/${offer._id}`} className="inline-flex items-center gap-2 font-semibold text-stone-900 hover:text-orange-700">
                        <Store className="w-4 h-4 text-gray-500" aria-hidden />{offer.storeName}
                      </Link>
                      <div className="flex flex-wrap items-center gap-2 text-sm text-gray-500 mt-1">
                        <span>{offer.distanceKm} km away</span>
                        <ShopStatus shop={offer} />
                        {i === 0 && offer.inStock && offers.length > 1 && <span className="badge badge-green">Best price</span>}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-lg font-bold text-stone-900">{money(offer.price)}<span className="text-sm text-gray-500 font-normal"> / {product.unit}</span></span>
                      <button
                        onClick={() => addToCart(offer, product._id, quantity)}
                        disabled={!offer.inStock || !offer.isOpen}
                        className="btn-primary btn-sm"
                        aria-label={`Add to cart from ${offer.storeName}`}
                      >
                        {offer.inStock ? <><Plus className="w-4 h-4" aria-hidden />Add</> : "Out of stock"}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <RelatedProducts category={product.category} excludeId={product._id} />
      {locationOpen && <LocationModal onClose={() => setLocationOpen(false)} />}
    </div>
  );
}
