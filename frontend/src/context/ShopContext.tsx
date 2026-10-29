"use client";
import { createContext, useEffect, useMemo, useRef, useState, ReactNode, useCallback } from "react";
import { toast } from "react-toastify";
import axiosInstance, { backendUrl } from "../utils/axiosInstance";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { io, Socket } from "socket.io-client";
import type { Category, LatLng, Product, Role, SavedAddress, User } from "../types";
import { useLanguage, type Lang } from "./LanguageContext";
import { getErrorMessage } from "../utils/errors";
import { translate } from "../i18n";
import { useDialog } from "../components/ui/DialogProvider";
import { stopPushOnThisDevice } from "../components/usePushNotifications";
import { returnHref } from "../utils/next";

// The cart always belongs to one shop: productId -> quantity (in the product's unit)
export type Cart = { storeId: string; storeName: string; items: Record<string, number> } | null;

type Fees = { serviceFee: number; pointValue: number; maxPointsShare: number };

type ShopContextType = {
  categories: Category[];
  currency: string;
  fees: Fees;
  // False until the fees have loaded; checkout waits for them
  feesReady: boolean;
  search: string;
  setSearch: React.Dispatch<React.SetStateAction<string>>;
  showSearch: boolean;
  setShowSearch: React.Dispatch<React.SetStateAction<boolean>>;

  cart: Cart;
  addToCart: (shop: { _id: string; storeName: string }, productId: string, quantity: number, options?: { silent?: boolean }) => Promise<boolean>;
  setCartQuantity: (productId: string, quantity: number) => void;
  replaceCart: (cart: Cart) => void;
  clearCart: () => void;
  getCartCount: () => number;

  // Where orders are delivered: the pin on the user's profile address, or one chosen as a guest
  deliveryLocation: LatLng | null;
  locationLabel: string;
  setGuestLocation: (location: LatLng, label: string) => void;
  // A saved address (someone else's) chosen for this order; null delivers to the user's own address
  deliverTo: SavedAddress | null;
  setDeliverTo: (address: SavedAddress | null) => void;

  lang: Lang;
  setLang: (lang: Lang) => void;

  navigate: ReturnType<typeof useRouter>;
  backendUrl: string;
  token: string;
  role: Role;
  user: User | null;
  userId: string | null;
  // true until the saved login has been restored and the profile loaded
  authLoading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUser: (user: User) => void;
  socket: Socket | null;
  // Goes up after the live connection comes back; screens reload what they may have missed
  liveVersion: number;
};

export const ShopContext = createContext<ShopContextType | null>(null);

const NO_PRODUCTS: Product[] = [];

// The catalogue, loaded only by screens that show products (not on login, orders, mess...), and
// shared through the query cache so several components on one screen make a single request.
// shortcut: loads up to 500 products in one go; switch to server-side search and paging when the catalogue grows past that
export const useProducts = () => {
  const { lang } = useLanguage();
  const query = useQuery({
    queryKey: ["products"],
    queryFn: async () => (await axiosInstance.get("/api/product/list", { params: { limit: 500 } })).data.products as Product[],
    staleTime: 5 * 60 * 1000,
  });
  useEffect(() => {
    // One toast however many components use the catalogue
    if (query.isError) toast.error(getErrorMessage(query.error, translate(lang, "common.somethingWrong")), { toastId: "products-error" });
  }, [query.isError, query.error, lang]);
  return { products: query.data ?? NO_PRODUCTS, isLoading: query.isLoading };
}

const readStored = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const ShopContextProvider = ({ children }: { children: ReactNode }) => {
  const currency = "৳";
  const [search, setSearch] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [cart, setCart] = useState<Cart>(null);
  const [guestLocation, setGuestLocationState] = useState<{ location: LatLng; label: string } | null>(null);
  const [deliverTo, setDeliverToState] = useState<SavedAddress | null>(null);
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [liveVersion, setLiveVersion] = useState(0);
  const [sessionRestored, setSessionRestored] = useState(false);
  const [profileChecked, setProfileChecked] = useState(false);
  const navigate = useRouter();
  const queryClient = useQueryClient();
  const dialog = useDialog();
  const { lang, setLang } = useLanguage();
  // Read by refreshUser, which must not change with the language (that would reconnect the socket)
  const langRef = useRef(lang);
  useEffect(() => { langRef.current = lang; }, [lang]);

  // Restore login, cart and guest location saved in this browser
  useEffect(() => {
    const savedToken = localStorage.getItem("token");
    const savedCart = readStored<Cart>("cart.v2", null);
    const savedGuest = readStored("guestLocation", null);
    const savedDeliverTo = readStored<SavedAddress | null>("deliverTo", null);
    queueMicrotask(() => {
      if (savedToken) setToken(savedToken);
      if (savedCart) setCart(savedCart);
      if (savedGuest) setGuestLocationState(savedGuest);
      if (savedDeliverTo?.location) setDeliverToState(savedDeliverTo);
      setSessionRestored(true);
    });
  }, []);

  useEffect(() => {
    if (sessionRestored) localStorage.setItem("cart.v2", JSON.stringify(cart));
  }, [cart, sessionRestored]);

  const setDeliverTo = useCallback((address: SavedAddress | null) => {
    setDeliverToState(address);
    if (address) localStorage.setItem("deliverTo", JSON.stringify(address));
    else localStorage.removeItem("deliverTo");
  }, []);

  const setGuestLocation = useCallback((location: LatLng, label: string) => {
    const value = { location, label };
    setGuestLocationState(value);
    localStorage.setItem("guestLocation", JSON.stringify(value));
  }, []);

  const clearSession = useCallback(() => {
    stopPushOnThisDevice();
    localStorage.removeItem("token");
    setToken("");
    setUser(null);
    // Mess, recipes and anything else cached belonged to this account
    queryClient.clear();
    window.dispatchEvent(new Event("auth:logout"));
  }, [queryClient]);

  // Logging out on purpose also clears the cart and saved location: phones are often shared in a mess.
  // (An expired session keeps them, so the same person can log back in and carry on.)
  const logout = useCallback(() => {
    clearSession();
    localStorage.removeItem("cart.v2");
    localStorage.removeItem("guestLocation");
    localStorage.removeItem("deliverTo");
    setCart(null);
    setGuestLocationState(null);
    setDeliverToState(null);
    navigate.push("/login");
  }, [clearSession, navigate]);

  // Shopkeepers and riders get Bangla unless they have picked a language themselves: many read English slowly
  useEffect(() => {
    if (user?.role !== "shopkeeper" && user?.role !== "delivery") return;
    try {
      if (!localStorage.getItem("lang")) setLang("bn");
    } catch { /* storage blocked: keep the current language */ }
  }, [user?.role, setLang]);

  // Fired by the axios interceptor when the API rejects the token
  useEffect(() => {
    const onExpired = () => {
      clearSession();
      toast.info(translate(lang, "nav.sessionExpired"));
      navigate.push(returnHref("/login"));
    };
    window.addEventListener("auth:expired", onExpired);
    return () => window.removeEventListener("auth:expired", onExpired);
  }, [clearSession, navigate, lang]);

  // On a flaky connection the profile request can fail. Keep showing "loading" and retry instead of
  // carrying on without a profile, which would treat a shopkeeper or rider as a plain customer.
  const refreshUser = useCallback(async () => {
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await axiosInstance.get("/api/user/profile");
        if (res.data.success) setUser(res.data.user);
        break;
      } catch (err) {
        // 401s are handled by the interceptor (it logs out)
        const status = (err as { response?: { status?: number } }).response?.status;
        if (status === 401 || attempt === 4) {
          if (status !== 401) toast.error(translate(langRef.current, "common.connectionProblem"), { toastId: "profile-error" });
          break;
        }
        // 1, 2, 4, 8 s apart, with jitter so many phones coming back online don't retry together
        await new Promise(resolve => setTimeout(resolve, 1000 * 2 ** attempt * (0.5 + Math.random())));
      }
    }
    setProfileChecked(true);
  }, []);

  const login = useCallback((newToken: string, newUser: User) => {
    localStorage.setItem("token", newToken);
    setToken(newToken);
    setUser(newUser);
  }, []);

  // Load the profile and open an authenticated socket whenever the user logs in
  useEffect(() => {
    if (!token) {
      queueMicrotask(() => setSocket(null));
      return;
    }
    queueMicrotask(() => {
      setProfileChecked(false);
      refreshUser();
    });
    // WebSocket only: works across several API servers without sticky sessions, and skips the polling handshake on slow networks
    const newSocket = io(backendUrl, { auth: { token }, transports: ["websocket"] });
    newSocket.on("connect_error", (err) => console.warn("Live updates unavailable:", err.message));
    // Events sent while the phone was offline are lost, so screens reload after a reconnect. A random
    // wait spreads the reloads: after a server restart every client reconnects at the same moment.
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    newSocket.io.on("reconnect", () => {
      clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => setLiveVersion(v => v + 1), Math.random() * 5000);
    });
    queueMicrotask(() => setSocket(newSocket));
    return () => {
      clearTimeout(reconnectTimer);
      newSocket.disconnect();
    };
  }, [token, refreshUser]);

  const { data: categoriesData } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await axiosInstance.get("/api/category/list")).data.categories as Category[],
    staleTime: 5 * 60 * 1000,
  });

  const { data: feesData } = useQuery({
    queryKey: ["fees"],
    queryFn: async () => {
      const { serviceFee, pointValue, maxPointsShare } = (await axiosInstance.get("/api/order/fees")).data;
      return { serviceFee, pointValue, maxPointsShare } as Fees;
    },
    staleTime: Infinity,
  });

  const categories = useMemo(() => categoriesData || [], [categoriesData]);
  const fees = feesData || { serviceFee: 0, pointValue: 0, maxPointsShare: 0 };


  // Returns false if the user chose to keep their cart from another shop
  const addToCart = useCallback(async (shop: { _id: string; storeName: string }, productId: string, quantity: number, options?: { silent?: boolean }) => {
    if (cart && cart.storeId !== shop._id && Object.keys(cart.items).length > 0) {
      const replace = await dialog.confirm({
        title: translate(lang, "nav.newCartTitle"),
        message: translate(lang, "nav.newCartText", { shop: cart.storeName }),
        confirmLabel: translate(lang, "nav.newCartConfirm", { shop: shop.storeName }),
        cancelLabel: translate(lang, "nav.keepCart"),
      });
      if (!replace) return false;
    }
    setCart(prev => {
      const base = prev && prev.storeId === shop._id ? prev : { storeId: shop._id, storeName: shop.storeName, items: {} };
      return { ...base, items: { ...base.items, [productId]: Math.round(((base.items[productId] || 0) + quantity) * 100) / 100 } };
    });
    if (!options?.silent) toast.success(translate(lang, "nav.addedToCart"));
    return true;
  }, [cart, dialog, lang]);

  const setCartQuantity = useCallback((productId: string, quantity: number) => {
    setCart(prev => {
      if (!prev) return prev;
      const items = { ...prev.items };
      if (quantity <= 0) delete items[productId];
      else items[productId] = Math.round(quantity * 100) / 100;
      return Object.keys(items).length ? { ...prev, items } : null;
    });
  }, []);

  const replaceCart = useCallback((value: Cart) => setCart(value), []);
  const clearCart = useCallback(() => setCart(null), []);

  // Number of different products in the cart
  const getCartCount = useCallback(() => (cart ? Object.keys(cart.items).length : 0), [cart]);

  const profileLocation = user?.address?.location;
  const hasProfileLocation = profileLocation?.lat !== undefined && profileLocation?.lng !== undefined;
  const deliveryLocation = deliverTo?.location || (hasProfileLocation ? (profileLocation as LatLng) : guestLocation?.location || null);
  const locationLabel = deliverTo ? deliverTo.label : hasProfileLocation
    ? user?.address?.area || user?.address?.city || translate(lang, "nav.savedAddress")
    : guestLocation?.label || "";

  const value: ShopContextType = {
    categories, currency, fees, feesReady: Boolean(feesData),
    search, setSearch, showSearch, setShowSearch,
    cart, addToCart, setCartQuantity, replaceCart, clearCart, getCartCount,
    deliveryLocation, locationLabel, setGuestLocation, deliverTo, setDeliverTo,
    lang, setLang,
    navigate, backendUrl, token,
    role: user?.role || "user",
    user,
    userId: user?._id || null,
    authLoading: !sessionRestored || (!!token && !user && !profileChecked),
    login, logout, refreshUser, setUser,
    socket,
    liveVersion,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
};

export default ShopContextProvider;
