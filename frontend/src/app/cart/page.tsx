"use client";
import { useState, useEffect, useContext, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { ShoppingCart, Store, ClipboardList, Trash2, Banknote, CreditCard, Smartphone, AlertTriangle, Star, Lock } from "lucide-react";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { newRequestId } from "../../utils/format";
import AddressForm, { addressFromProfile, isAddressComplete, EMPTY_ADDRESS } from "../../components/AddressForm";
import QuantityInput from "../../components/QuantityInput";
import { ShopStatus } from "../../components/ShopCard";
import SafeImage from "../../components/ui/SafeImage";
import EmptyState from "../../components/ui/EmptyState";
import PageHeader from "../../components/ui/PageHeader";
import type { IfMissing, OrderAddress, Product, Shop } from "../../types";
import { useT, useCatalogue, type TranslationKey, useMoney } from "../../i18n";
import { returnHref } from "../../utils/next";

const Step = ({ number, title, children }: { number: number; title: string; children: React.ReactNode }) => (
  <section className="panel p-4 sm:p-6">
    <h2 className="flex items-center gap-3 text-lg font-bold text-stone-900 mb-4">
      <span className="w-8 h-8 rounded-full bg-orange-600 text-white text-sm flex items-center justify-center flex-shrink-0">{number}</span>
      {title}
    </h2>
    {children}
  </section>
);

// bKash and Nagad are online payments that skip the gateway's list and open the wallet directly
type PaymentChoice = "COD" | "bkash" | "nagad" | "Online";
const PAYMENT_OPTIONS: { value: PaymentChoice; icon: typeof Banknote; label: TranslationKey; hint: TranslationKey }[] = [
  { value: "COD", icon: Banknote, label: "cart.cod", hint: "cart.codHint" },
  { value: "bkash", icon: Smartphone, label: "cart.bkash", hint: "cart.walletHint" },
  { value: "nagad", icon: Smartphone, label: "cart.nagad", hint: "cart.walletHint" },
  { value: "Online", icon: CreditCard, label: "cart.online", hint: "cart.onlineHint" },
];

export default function CartPage() {
  const money = useMoney();
  const router = useRouter();
  const { token, user, authLoading, fees, cart, setCartQuantity, clearCart, deliveryLocation, setUser, feesReady, deliverTo } = useContext(ShopContext)!;

  const [shop, setShop] = useState<Shop | null>(null);
  const [shopProducts, setShopProducts] = useState<Product[]>([]);
  const [address, setAddress] = useState<OrderAddress>(EMPTY_ADDRESS);
  const [saveAddress, setSaveAddress] = useState(true);
  const [payment, setPayment] = useState<PaymentChoice>("COD");
  const paymentMethod = payment === "COD" ? "COD" : "Online";
  const [usePoints, setUsePoints] = useState(false);
  const [ifMissing, setIfMissing] = useState<IfMissing>("call");
  // An item's own choice overrides the order's (e.g. "remove" for everything but "call me" for the fish)
  const [itemChoice, setItemChoice] = useState<Record<string, IfMissing>>({});
  const [wantsPhoto, setWantsPhoto] = useState(false);
  const [placing, setPlacing] = useState(false);
  // Same id for retries of this checkout; a new one once the cart or payment choice changes
  const [requestId, setRequestId] = useState(newRequestId);
  useEffect(() => {
    queueMicrotask(() => setRequestId(newRequestId()));
  }, [cart, paymentMethod]);
  const t = useT();
  const catalogue = useCatalogue();

  // Prefill the address once the profile is known: the chosen saved place, or the user's own address
  useEffect(() => {
    if (!authLoading) {
      queueMicrotask(() => setAddress(deliverTo
        ? { fullName: deliverTo.fullName, phone: deliverTo.phone, street: deliverTo.street, area: deliverTo.area, city: deliverTo.city, notes: deliverTo.notes, location: deliverTo.location }
        : addressFromProfile(user, deliveryLocation)));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user?._id, deliverTo?.label]);

  // Load the shop and its current prices
  const cartStoreId = cart?.storeId;
  const addressLocation = address.location;
  // Moving the pin re-checks delivery and fee; an older, slower answer must not overwrite a newer one
  useEffect(() => {
    if (!cartStoreId) return;
    const request = new AbortController();
    axiosInstance.get(`/api/stores/${cartStoreId}`, { params: addressLocation || {}, signal: request.signal })
      .then(res => setShop(res.data.store))
      .catch(() => { if (!request.signal.aborted) setShop(null); });
    return () => request.abort();
  }, [cartStoreId, addressLocation]);

  // Prices don't depend on the pin, so they load once per shop
  useEffect(() => {
    if (!cartStoreId) return;
    const request = new AbortController();
    axiosInstance.get("/api/product/list", { params: { storeId: cartStoreId, limit: 500 }, signal: request.signal })
      .then(res => setShopProducts(res.data.products))
      .catch(() => { if (!request.signal.aborted) setShopProducts([]); });
    return () => request.abort();
  }, [cartStoreId]);

  const lines = useMemo(() => Object.entries(cart?.items || {}).map(([productId, quantity]) => {
    const product = shopProducts.find(p => p._id === productId);
    return { productId, quantity, product, lineTotal: product && product.inStock ? (product.shopPrice ?? 0) * quantity : 0 };
  }), [cart, shopProducts]);

  // Fish, meat and vegetables are weighed at the shop, so their total can move a little
  const hasWeighed = lines.some(l => l.product && ["kg", "g", "l", "ml"].includes(l.product.unit));
  const unavailable = lines.filter(l => shopProducts.length > 0 && (!l.product || !l.product.inStock));
  const itemsTotal = Math.round(lines.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100;
  const deliveryFee = shop?.deliveryFee ?? 0;
  const maxPoints = Math.floor((itemsTotal * fees.maxPointsShare) / (fees.pointValue || 1));
  const pointsToUse = usePoints && user ? Math.min(user.points, maxPoints) : 0;
  const pointsDiscount = Math.round(pointsToUse * fees.pointValue * 100) / 100;
  const total = itemsTotal > 0 ? Math.round((itemsTotal + deliveryFee + fees.serviceFee - pointsDiscount) * 100) / 100 : 0;
  const belowMinimum = shop ? itemsTotal < shop.minOrder : false;
  // Without the fees the total would show less than the server charges
  const cannotOrder = placing || !feesReady || itemsTotal === 0 || belowMinimum || !shop?.isOpen || shop?.deliversHere === false;

  const checkout = async () => {
    if (!token) {
      toast.info(t("cart.loginFirst"));
      return router.push(returnHref("/login"));
    }
    // Every order needs a verified email; the code screen brings the customer back here, cart intact
    if (!user?.emailVerified) {
      toast.info(t("cart.verifyFirst"));
      return router.push(returnHref("/verify-email"));
    }
    if (!cart || !shop || !user) return;
    if (unavailable.length) return toast.error(t("cart.removeUnavailable"));
    if (!isAddressComplete(address)) {
      document.getElementById("delivery-step")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return toast.error(t("cart.needAddress"));
    }

    setPlacing(true);
    try {
      const res = await axiosInstance.post("/api/order/place", {
        storeId: cart.storeId,
        items: lines.map(({ productId, quantity }) => ({ productId, quantity, ...(itemChoice[productId] && { ifMissing: itemChoice[productId] }) })),
        address,
        paymentMethod,
        usePoints,
        requestId,
        ifMissing,
        wantsPhoto,
      });
      const order = res.data.order;

      if (deliverTo && user) {
        // Remember the person's name, phone and street for the next order to this place
        const place = { ...deliverTo, ...address, area: address.area || "", notes: address.notes || "" };
        axiosInstance.put("/api/user/profile", { savedAddresses: (user.savedAddresses || []).map(a => a.label === deliverTo.label ? place : a) })
          .then(r => setUser(r.data.user))
          .catch(() => {});
      } else if (saveAddress) {
        const profileAddress = { street: address.street, area: address.area || "", city: address.city, postcode: user.address?.postcode || "", notes: address.notes || "", location: address.location };
        axiosInstance.put("/api/user/profile", { address: profileAddress, ...(user.phone ? {} : { phone: address.phone }) })
          .then(r => setUser(r.data.user))
          .catch(() => {});
      }
      clearCart();

      if (paymentMethod === "Online") {
        const wallet = payment === "bkash" || payment === "nagad" ? payment : undefined;
        const session = await axiosInstance.post("/api/payment/init", { orderId: order._id, wallet });
        window.location.assign(session.data.url);
        return;
      }
      toast.success(t("cart.placedCod"));
      router.push("/orders");
    } catch (err) {
      toast.error(getErrorMessage(err, t("cart.placeFailed")));
      // An online order that couldn't start payment can be paid from My Orders
      if (paymentMethod === "Online") router.push("/orders");
    } finally {
      setPlacing(false);
    }
  };

  if (!cart || Object.keys(cart.items).length === 0) {
    return (
      <div className="page page-narrow">
        <EmptyState
          icon={ShoppingCart}
          title={t("cart.emptyTitle")}
          description={t("cart.emptyText")}
          action={<>
            <Link href="/shops" className="btn-primary"><Store className="w-5 h-5" aria-hidden />{t("cart.browseShops")}</Link>
            <Link href="/grocery-list" className="btn-secondary"><ClipboardList className="w-5 h-5" aria-hidden />{t("cart.bazarList")}</Link>
          </>}
        />
      </div>
    );
  }

  // The total is already shown beside the button, so the label stays short
  const placeLabel = placing ? t("cart.placing") : paymentMethod === "Online" ? t("cart.payNow") : t("cart.place");

  return (
    <div className="page page-medium pb-32 lg:pb-12">
      <PageHeader
        title={t("cart.title")}
        description={<span className="flex flex-wrap items-center gap-2">{t("cart.from")} <Link href={`/shop/${cart.storeId}`} className="font-semibold text-orange-700 hover:underline">{cart.storeName}</Link>{shop && <ShopStatus shop={shop} />}</span>}
      />

      {shop?.deliversHere === false && (
        <div className="flex items-start gap-2 mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-red-800">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" aria-hidden />
          <span>{t("cart.noDelivery", { shop: shop.storeName })} <Link href="/shops" className="font-semibold underline">{t("cart.nearerShop")}</Link></span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-8 items-start">
        <div className="lg:col-span-2 space-y-5">
          <Step number={1} title={t("cart.items", { count: lines.length })}>
            <ul className="divide-y divide-stone-100 -my-2">
              {lines.map(({ productId, quantity, product, lineTotal }) => (
                <li key={productId} className="py-3 flex flex-wrap items-center gap-3 sm:gap-4">
                  <SafeImage src={product?.image?.[0]} label={product ? catalogue.name(product) : undefined} className="w-16 h-16 rounded-xl object-cover flex-shrink-0" />
                  <div className="flex-1 min-w-[9rem]">
                    <p className="font-semibold text-stone-900">{product ? catalogue.name(product) : t("cart.loadingItem")}</p>
                    {product && (product.inStock
                      ? <p className="text-sm text-gray-500">{t("cart.perUnit", { price: money(product.shopPrice ?? 0), unit: catalogue.unit(product.unit) })}</p>
                      : <p className="text-sm font-semibold text-red-700">{t("cart.unavailable")}</p>)}
                    {product?.inStock && (
                      <select value={itemChoice[productId] || ""} onChange={e => setItemChoice({ ...itemChoice, [productId]: e.target.value as IfMissing })}
                        aria-label={t("cart.itemIfMissing", { name: catalogue.name(product) })} className="mt-1 block text-sm bg-transparent text-gray-600 border-0 p-0 underline decoration-dotted min-h-8 field-sizing-content max-w-full">
                        <option value="">{t("cart.itemIfMissing.default", { choice: t(`cart.ifMissing.${ifMissing}`) })}</option>
                        {(["call", "similar", "remove"] as const).map(c => <option key={c} value={c}>{t("cart.itemIfMissing.choice", { choice: t(`cart.ifMissing.${c}`) })}</option>)}
                      </select>
                    )}
                  </div>
                  <div className="flex items-center gap-3 w-full sm:w-auto justify-between">
                    {product && <QuantityInput value={quantity} unit={product.unit} min={0} label={catalogue.name(product)} onChange={v => setCartQuantity(productId, v)} />}
                    <p className="w-20 text-right font-bold text-stone-900">{money(lineTotal)}</p>
                    <button onClick={() => setCartQuantity(productId, 0)} className="btn-ghost !p-2 !min-h-0" aria-label={t("cart.removeItem", { name: product ? catalogue.name(product) : t("cart.item") })}>
                      <Trash2 className="w-5 h-5" aria-hidden />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </Step>

          <div id="delivery-step" className="scroll-mt-24">
            <Step number={2} title={t("cart.address")}>
              {deliverTo && <p className="mb-3 rounded-xl bg-blue-50 border border-blue-100 text-blue-900 text-sm px-3 py-2">{t("cart.deliveringTo", { label: deliverTo.label })}</p>}
              <AddressForm value={address} onChange={setAddress} />
              {token && !deliverTo && (
                <label className="flex items-center gap-3 mt-4 text-stone-700 cursor-pointer">
                  <input type="checkbox" checked={saveAddress} onChange={e => setSaveAddress(e.target.checked)} className="w-5 h-5 accent-orange-600" />
                  {t("cart.saveAddress")}
                </label>
              )}
            </Step>
          </div>

          <Step number={3} title={t("cart.payment")}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label={t("cart.paymentMethod")}>
              {PAYMENT_OPTIONS.map(({ value, icon: Icon, label, hint }) => (
                <label key={value} className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-colors ${payment === value ? "border-orange-600 bg-orange-50" : "border-stone-200 hover:border-stone-300"}`}>
                  <input type="radio" name="payment" checked={payment === value} onChange={() => setPayment(value)} className="mt-1 w-5 h-5 accent-orange-600" />
                  <span>
                    <span className="flex items-center gap-2 font-semibold text-stone-900"><Icon className="w-5 h-5 text-orange-600" aria-hidden />{t(label)}</span>
                    <span className="block text-sm text-gray-500 mt-0.5">{t(hint)}</span>
                  </span>
                </label>
              ))}
            </div>
            <fieldset className="mt-4">
              <legend className="font-semibold text-stone-900 mb-2">{t("cart.ifMissing")}</legend>
              <div className="flex flex-wrap gap-2">
                {(["call", "similar", "remove"] as const).map(choice => (
                  <label key={choice} className={`flex items-center gap-2 min-h-11 px-3 rounded-xl border-2 cursor-pointer text-sm ${ifMissing === choice ? "border-orange-600 bg-orange-50" : "border-stone-200"}`}>
                    <input type="radio" name="ifMissing" checked={ifMissing === choice} onChange={() => setIfMissing(choice)} className="w-4 h-4 accent-orange-600" />
                    {t(`cart.ifMissing.${choice}`)}
                  </label>
                ))}
              </div>
              {hasWeighed && <p className="text-sm text-gray-500 mt-2">{t("cart.weighedNote")}</p>}
            </fieldset>
            <label className="flex items-start gap-3 mt-4 cursor-pointer">
              <input type="checkbox" checked={wantsPhoto} onChange={e => setWantsPhoto(e.target.checked)} className="mt-0.5 w-5 h-5 accent-orange-600" />
              <span>
                <span className="block font-semibold text-stone-900">{t("cart.wantsPhoto")}</span>
                <span className="block text-sm text-gray-500">{t("cart.wantsPhotoHint")}</span>
              </span>
            </label>
            {user && user.points > 0 && maxPoints > 0 && (
              <label className="flex items-start gap-3 mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                <input type="checkbox" checked={usePoints} onChange={e => setUsePoints(e.target.checked)} className="mt-0.5 w-5 h-5 accent-orange-600" />
                <span className="text-stone-800">
                  <span className="flex items-center gap-1.5 font-semibold"><Star className="w-4 h-4 fill-amber-400 text-amber-500" aria-hidden />{t("cart.usePoints", { points: Math.min(user.points, maxPoints) })}</span>
                  <span className="text-sm text-gray-500">{t("cart.pointsSave", { amount: money(Math.round(Math.min(user.points, maxPoints) * fees.pointValue * 100) / 100), points: user.points })}</span>
                </span>
              </label>
            )}
          </Step>
        </div>

        {/* Summary: a side card on desktop */}
        <aside className="panel p-5 sm:p-6 space-y-4 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold text-stone-900">{t("cart.summary")}</h2>
          <dl className="space-y-2.5 text-stone-700">
            <Row label={t("cart.itemsTotal")} value={money(itemsTotal)} />
            <Row label={t("cart.deliveryFee")} value={money(itemsTotal > 0 ? deliveryFee : 0)} />
            <Row label={t("cart.serviceFee")} value={money(itemsTotal > 0 ? fees.serviceFee : 0)} />
            {pointsDiscount > 0 && <Row label={t("cart.pointsDiscount")} value={`−${money(pointsDiscount)}`} />}
            <div className="flex justify-between text-lg font-bold text-stone-900 pt-3 border-t border-stone-200">
              <dt>{t("cart.total")}</dt>
              <dd>{money(total)}</dd>
            </div>
          </dl>
          {belowMinimum && shop && <p className="text-sm text-red-700">{t("cart.minOrder", { shop: cart.storeName, min: money(shop.minOrder), more: money(Math.round((shop.minOrder - itemsTotal) * 100) / 100) })}</p>}
          {shop && !shop.isOpen && <p className="text-sm text-gray-500">{t("cart.closed", { time: shop.openTime })}</p>}
          {/* Desktop only: phones and tablets use the sticky bar below. The wrapper hides it because .btn-primary sets its own display */}
          <div className="hidden lg:block">
            <button onClick={checkout} disabled={cannotOrder} className="btn-primary btn-lg btn-block">{placeLabel}</button>
          </div>
          <p className="flex items-center gap-1.5 text-sm text-gray-500"><Lock className="w-4 h-4" aria-hidden />{t("cart.pricesConfirmed")}</p>
        </aside>
      </div>

      {/* Phones and tablets: total and button stay in reach above the tab bar */}
      <div className="lg:hidden fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 bg-white border-t border-stone-200 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center gap-4">
          <div className="flex-shrink-0">
            <p className="text-sm text-gray-500 leading-tight">{t("cart.total")}</p>
            <p className="text-xl font-bold text-stone-900 leading-tight">{money(total)}</p>
          </div>
          <button onClick={checkout} disabled={cannotOrder} className="btn-primary btn-lg flex-1">{placeLabel}</button>
        </div>
      </div>
    </div>
  );
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between">
    <dt>{label}</dt>
    <dd className="font-medium">{value}</dd>
  </div>
);
