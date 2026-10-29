"use client";
import Link from "next/link";
import { useContext } from "react";
import { ArrowRight } from "lucide-react";
import { ShopContext, useProducts } from "../context/ShopContext";
import SafeImage from "./ui/SafeImage";
import { useT, useCatalogue } from "../i18n";

type ProductItemProps = { id: string; image: string[] | string; name: string; price: number };

export function ProductSkeleton() {
  return (
    <div className="card">
      <div className="skeleton aspect-square" />
      <div className="p-3 space-y-2">
        <div className="skeleton h-4 w-3/4 rounded" />
        <div className="skeleton h-4 w-1/2 rounded" />
      </div>
    </div>
  );
}

// Catalogue card: shows the typical price; shop prices are compared on the product page
export default function ProductItem({ id, image, name, price }: ProductItemProps) {
  const { currency } = useContext(ShopContext)!;
  const { products } = useProducts();
  const imgSrc = Array.isArray(image) ? image[0] : image;
  const product = products.find(p => p._id === id);
  const t = useT();
  const catalogue = useCatalogue();
  // In Bangla the Bangla name leads and the English one is the subtitle
  const title = product ? catalogue.name(product) : name;
  const subtitle = product?.nameBn && title !== name ? name : product?.nameBn;

  return (
    <Link href={`/product/${id}`} className="card group flex flex-col">
      <div className="product-image-wrapper aspect-square relative">
        <SafeImage src={imgSrc} label={title} className="w-full h-full object-cover" />
        {product?.bestseller && <span className="badge badge-orange absolute top-2 left-2">{t("product.popular")}</span>}
      </div>
      <div className="p-3 sm:p-4 flex flex-col flex-1">
        <h3 className="font-semibold text-stone-900 leading-snug line-clamp-2">{title}</h3>
        {subtitle && <p className="text-sm text-gray-500 truncate">{subtitle}</p>}
        <p className="mt-2 text-sm text-gray-500">
          {t("product.about")} <span className="text-base font-bold text-stone-900">{currency}{price}</span>{product ? ` / ${catalogue.unit(product.unit)}` : ""}
        </p>
        <span className="mt-auto pt-3 inline-flex items-center gap-1 text-sm font-semibold text-orange-700 group-hover:gap-2 transition-all">
          {t("product.compare")} <ArrowRight className="w-4 h-4" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
