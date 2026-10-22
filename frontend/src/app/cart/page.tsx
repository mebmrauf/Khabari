"use client";
import { useState, useEffect, useContext, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { ShoppingCart, Store, ClipboardList, Trash2, Banknote, CreditCard, AlertTriangle, Star, Lock } from "lucide-react";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { money } from "../../utils/format";
import AddressForm, { addressFromProfile, isAddressComplete, EMPTY_ADDRESS } from "../../components/AddressForm";
import QuantityInput from "../../components/QuantityInput";
import { ShopStatus } from "../../components/ShopCard";
import SafeImage from "../../components/ui/SafeImage";
import EmptyState from "../../components/ui/EmptyState";
import PageHeader from "../../components/ui/PageHeader";
import type { OrderAddress, Product, Shop } from "../../types";

const Step = ({ number, title, children }: { number: number; title: string; children: React.ReactNode }) => (
  <section className="panel p-4 sm:p-6">
    <h2 className="flex items-center gap-3 text-lg font-bold text-stone-900 mb-4">
      <span className="w-8 h-8 rounded-full bg-orange-600 text-white text-sm flex items-center justify-center flex-shrink-0">{number}</span>
      {title}
    </h2>
    {children}
  </section>
);

const PAYMENT_OPTIONS = [
  { value: "COD", icon: Banknote, label: "Cash on delivery", hint: "Pay the rider when your bazar arrives" },
  { value: "Online", icon: CreditCard, label: "Pay online", hint: "bKash, Nagad, cards and more, through SSLCommerz" },
] as const;

export default function CartPage() {
  const router = useRouter();
  const { token, user, authLoading, fees, cart, setCartQuantity, clearCart, deliveryLocation, setUser } = useContext(ShopContext)!;

  const [shop, setShop] = useState<Shop | null>(null);
  const [shopProducts, setShopProducts] = useState<Product[]>([]);
  const [address, setAddress] = useState<OrderAddress>(EMPTY_ADDRESS);
  const [saveAddress, setSaveAddress] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<"COD" | "Online">("COD");
  const [usePoints, setUsePoints] = useState(false);
  const [placing, setPlacing] = useState(false);

  // Prefill the address once the profile is known
  useEffect(() => {
    if (!authLoading) setAddress(addressFromProfile(user, deliveryLocation));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user?._id]);

  // Load the shop and its current prices
  useEffect(() => {
    if (!cart) return;
    axiosInstance.get(`/api/stores/${cart.storeId}`, { params: address.location || {} })
      .then(res => setShop(res.data.store))
      .catch(() => setShop(null));
    axiosInstance.get("/api/product/list", { params: { storeId: cart.storeId, limit: 500 } })
      .then(res => setShopProducts(res.data.products))
      .catch(() => setShopProducts([]));
  }, [cart?.storeId, address.location]);

  const lines = useMemo(() => Object.entries(cart?.items || {}).map(([productId, quantity]) => {
    const product = shopProducts.find(p => p._id === productId);
    return { productId, quantity, product, lineTotal: product && product.inStock ? (product.shopPrice ?? 0) * quantity : 0 };
  }), [cart, shopProducts]);

  const unavailable = lines.filter(l => shopProducts.length > 0 && (!l.product || !l.product.inStock));
  const itemsTotal = Math.round(lines.reduce((sum, l) => sum + l.lineTotal, 0) * 100) / 100;
  const deliveryFee = shop?.deliveryFee ?? 0;
  const maxPoints = Math.floor((itemsTotal * fees.maxPointsShare) / (fees.pointValue || 1));
  const pointsToUse = usePoints && user ? Math.min(user.points, maxPoints) : 0;
  const pointsDiscount = Math.round(pointsToUse * fees.pointValue * 100) / 100;
  const total = itemsTotal > 0 ? Math.round((itemsTotal + deliveryFee + fees.serviceFee - pointsDiscount) * 100) / 100 : 0;
  const belowMinimum = shop ? itemsTotal < shop.minOrder : false;
  const cannotOrder = placing || itemsTotal === 0 || belowMinimum || !shop?.isOpen || shop?.deliversHere === false;

  const checkout = async () => {
    if (!token) {
      toast.info("Please log in to place your order");
      return router.push("/login");
    }
    if (!user?.emailVerified) {
      toast.info("Please verify your email first");
      return router.push("/verify-email");
    }
    if (!cart || !shop) return;
    if (unavailable.length) return toast.error("Remove the items that are no longer available");
    if (!isAddressComplete(address)) {
      document.getElementById("delivery-step")?.scrollIntoView({ behavior: "smooth", block: "start" });
      return toast.error("Please fill in your address and pin it on the map");
    }

    setPlacing(true);
    try {
      const res = await axiosInstance.post("/api/order/place", {
        storeId: cart.storeId,
        items: lines.map(({ productId, quantity }) => ({ productId, quantity })),
        address,
        paymentMethod,
        usePoints,
      });
      const order = res.data.order;

      if (saveAddress) {
        const profileAddress = { street: address.street, area: address.area || "", city: address.city, postcode: user.address?.postcode || "", notes: address.notes || "", location: address.location };
        axiosInstance.put("/api/user/profile", { address: profileAddress, ...(user.phone ? {} : { phone: address.phone }) })
          .then(r => setUser(r.data.user))
          .catch(() => {});
      }
      clearCart();

      if (paymentMethod === "Online") {
        const payment = await axiosInstance.post("/api/payment/init", { orderId: order._id });
        window.location.assign(payment.data.url);
        return;
      }
      toast.success("Order placed. You'll pay cash on delivery.");
      router.push("/orders");
    } catch (err) {
      toast.error(getErrorMessage(err, "Failed to place order"));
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
          title="Your cart is empty"
          description="Order from a shop near you, or turn your meal plan into a bazar list."
          action={<>
            <Link href="/shops" className="btn-primary"><Store className="w-5 h-5" aria-hidden />Browse shops</Link>
            <Link href="/grocery-list" className="btn-secondary"><ClipboardList className="w-5 h-5" aria-hidden />My bazar list</Link>
          </>}
        />
      </div>
    );
  }

  // The total is already shown beside the button, so the label stays short
  const placeLabel = placing ? "Placing order..." : paymentMethod === "Online" ? "Pay now" : "Place order";

  return (
    <div className="page page-medium pb-32 lg:pb-12">
      <PageHeader
        title="Checkout"
        description={<span className="flex flex-wrap items-center gap-2">From <Link href={`/shop/${cart.storeId}`} className="font-semibold text-orange-700 hover:underline">{cart.storeName}</Link>{shop && <ShopStatus shop={shop} />}</span>}
      />

      {shop?.deliversHere === false && (
        <div className="flex items-start gap-2 mb-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-red-800">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" aria-hidden />
          <span>{shop.storeName} doesn&apos;t deliver to the pinned address. Move the pin or choose a <Link href="/shops" className="font-semibold underline">nearer shop</Link>.</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 lg:gap-8 items-start">
        <div className="lg:col-span-2 space-y-5">
          <Step number={1} title={`Items (${lines.length})`}>
            <ul className="divide-y divide-stone-100 -my-2">
              {lines.map(({ productId, quantity, product, lineTotal }) => (
                <li key={productId} className="py-3 flex flex-wrap items-center gap-3 sm:gap-4">
                  <SafeImage src={product?.image?.[0]} className="w-16 h-16 rounded-xl object-cover flex-shrink-0" />
                  <div className="flex-1 min-w-[9rem]">
                    <p className="font-semibold text-stone-900">{product?.name || "Loading..."}</p>
                    {product && (product.inStock
                      ? <p className="text-sm text-gray-500">{money(product.shopPrice ?? 0)} per {product.unit}</p>
                      : <p className="text-sm font-semibold text-red-700">No longer available</p>)}
                  </div>
                  <div className="flex items-center gap-3 w-full sm:w-auto justify-between">
                    {product && <QuantityInput value={quantity} unit={product.unit} label={product.name} onChange={v => setCartQuantity(productId, v)} />}
                    <p className="w-20 text-right font-bold text-stone-900">{money(lineTotal)}</p>
                    <button onClick={() => setCartQuantity(productId, 0)} className="btn-ghost !p-2 !min-h-0" aria-label={`Remove ${product?.name || "item"}`}>
                      <Trash2 className="w-5 h-5" aria-hidden />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </Step>

          <div id="delivery-step" className="scroll-mt-24">
            <Step number={2} title="Delivery address">
              <AddressForm value={address} onChange={setAddress} />
              {token && (
                <label className="flex items-center gap-3 mt-4 text-stone-700 cursor-pointer">
                  <input type="checkbox" checked={saveAddress} onChange={e => setSaveAddress(e.target.checked)} className="w-5 h-5 accent-orange-600" />
                  Save this as my address
                </label>
              )}
            </Step>
          </div>

          <Step number={3} title="Payment">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Payment method">
              {PAYMENT_OPTIONS.map(({ value, icon: Icon, label, hint }) => (
                <label key={value} className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-colors ${paymentMethod === value ? "border-orange-600 bg-orange-50" : "border-stone-200 hover:border-stone-300"}`}>
                  <input type="radio" name="payment" checked={paymentMethod === value} onChange={() => setPaymentMethod(value)} className="mt-1 w-5 h-5 accent-orange-600" />
                  <span>
                    <span className="flex items-center gap-2 font-semibold text-stone-900"><Icon className="w-5 h-5 text-orange-600" aria-hidden />{label}</span>
                    <span className="block text-sm text-gray-500 mt-0.5">{hint}</span>
                  </span>
                </label>
              ))}
            </div>
            {user && user.points > 0 && maxPoints > 0 && (
              <label className="flex items-start gap-3 mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 cursor-pointer">
                <input type="checkbox" checked={usePoints} onChange={e => setUsePoints(e.target.checked)} className="mt-0.5 w-5 h-5 accent-orange-600" />
                <span className="text-stone-800">
                  <span className="flex items-center gap-1.5 font-semibold"><Star className="w-4 h-4 fill-amber-400 text-amber-500" aria-hidden />Use {Math.min(user.points, maxPoints)} reward points</span>
                  <span className="text-sm text-gray-500">Save {money(Math.round(Math.min(user.points, maxPoints) * fees.pointValue * 100) / 100)} (you have {user.points} points)</span>
                </span>
              </label>
            )}
          </Step>
        </div>

        {/* Summary: a side card on desktop */}
        <aside className="panel p-5 sm:p-6 space-y-4 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold text-stone-900">Order summary</h2>
          <dl className="space-y-2.5 text-stone-700">
            <Row label="Items" value={money(itemsTotal)} />
            <Row label="Delivery fee" value={money(itemsTotal > 0 ? deliveryFee : 0)} />
            <Row label="Service fee" value={money(itemsTotal > 0 ? fees.serviceFee : 0)} />
            {pointsDiscount > 0 && <Row label="Points discount" value={`−${money(pointsDiscount)}`} />}
            <div className="flex justify-between text-lg font-bold text-stone-900 pt-3 border-t border-stone-200">
              <dt>Total</dt>
              <dd>{money(total)}</dd>
            </div>
          </dl>
          {belowMinimum && shop && <p className="text-sm text-red-700">{cart.storeName} needs a minimum order of {money(shop.minOrder)} (add {money(Math.round((shop.minOrder - itemsTotal) * 100) / 100)} more).</p>}
          {shop && !shop.isOpen && <p className="text-sm text-gray-500">The shop is closed now. It opens at {shop.openTime}.</p>}
          {/* Desktop only: phones and tablets use the sticky bar below. The wrapper hides it because .btn-primary sets its own display */}
          <div className="hidden lg:block">
            <button onClick={checkout} disabled={cannotOrder} className="btn-primary btn-lg btn-block">{placeLabel}</button>
          </div>
          <p className="flex items-center gap-1.5 text-sm text-gray-500"><Lock className="w-4 h-4" aria-hidden />Prices are confirmed by the shop when you order.</p>
        </aside>
      </div>

      {/* Phones and tablets: total and button stay in reach above the tab bar */}
      <div className="lg:hidden fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 bg-white border-t border-stone-200 px-4 py-3">
        <div className="max-w-3xl mx-auto flex items-center gap-4">
          <div className="flex-shrink-0">
            <p className="text-sm text-gray-500 leading-tight">Total</p>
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
