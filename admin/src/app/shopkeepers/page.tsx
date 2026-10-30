"use client";
import { useT, useLocale } from "../../i18n";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { money, type LatLng } from "../../types";
import { useDialog } from "../../components/ui/DialogProvider";
import { Star, ExternalLink } from "lucide-react";

type StoreStatus = "Pending" | "Active" | "Suspended" | "Rejected";

type Store = {
  _id: string;
  storeName: string;
  phone: string;
  address: { street: string; area: string; city: string };
  location: LatLng;
  status: StoreStatus;
  rejectReason: string;
  nidNumber: string;
  tradeLicense: string;
  photos: string[];
  deliveryRadiusKm: number;
  deliveryFee: number;
  minOrder: number;
  openTime: string;
  closeTime: string;
  rating: number;
  verified?: boolean;
  usualDeliveryMinutes?: number | null;
  inventoryCount: number;
  riders: string[];
  shopkeeper?: { name: string; email: string; phone?: string; emailVerified: boolean } | null;
  createdAt: string;
};

const STATUS_STYLE: Record<StoreStatus, string> = {
  Pending: "bg-yellow-100 text-yellow-800",
  Active: "bg-green-100 text-green-700",
  Suspended: "bg-red-100 text-red-700",
  Rejected: "bg-gray-200 text-gray-600",
};

export default function Shops() {
  const t = useT();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const dialog = useDialog();
  const [filter, setFilter] = useState<StoreStatus | "">("Pending");

  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["adminStores", filter, query, page],
    queryFn: async () => (await axiosInstance.get("/api/admin/stores", { params: { status: filter || undefined, q: query || undefined, page, limit: 30 } })).data as { stores: Store[]; pagination: { pages: number } },
  });
  const stores = data?.stores || [];
  const pages = data?.pagination.pages || 1;

  const decide = useMutation({
    mutationFn: async (body: { storeId: string; action: string; reason?: string }) => (await axiosInstance.put("/api/admin/store", body)).data,
    onSuccess: (data) => {
      toast.success(data.message);
      queryClient.invalidateQueries({ queryKey: ["adminStores"] });
      queryClient.invalidateQueries({ queryKey: ["dashboardStats"] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  // "Verified shop" badge, after someone from Khabari has visited the shop
  const verify = useMutation({
    mutationFn: async (body: { id: string; verified: boolean }) => (await axiosInstance.put("/api/admin/store/verify", body)).data,
    onSuccess: (data) => { toast.success(data.message); queryClient.invalidateQueries({ queryKey: ["adminStores"] }); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const withReason = async (storeId: string, action: "reject" | "suspend", question: string) => {
    const reason = await dialog.prompt({ title: action === "reject" ? t("Reject application") : t("Suspend shop"), label: question, multiline: true, required: action === "reject", confirmLabel: action === "reject" ? t("Reject") : t("Suspend") });
    if (reason === null) return;
    if (action === "reject" && !reason.trim()) return toast.error(t("Give a reason so the applicant knows what to fix"));
    decide.mutate({ storeId, action, reason: reason.trim() });
  };

  return (
    <div>
      <div className="space-y-3 mb-6">
        <h1 className="text-2xl font-bold text-gray-900"> {t("Shops & Applications")} </h1>
        <input value={search} onChange={e => setSearch(e.target.value)} aria-label={t("Search shops")} placeholder={t("Search shops...")} className="input-field sm:max-w-sm" />
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
          {(["Pending", "Active", "Suspended", "Rejected", ""] as const).map(s => (
            <button key={s || "all"} onClick={() => { setFilter(s); setPage(1); }} className={`px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap ${filter === s ? "bg-orange-600 text-white" : "bg-white border border-gray-200 text-gray-600"}`}>
              {t(s === "Pending" ? "Applications" : s || "All")}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? <p className="text-gray-500"> {t("Loading...")} </p> : isError ? <p className="text-red-500"> {t("Error:")} {getErrorMessage(error)}</p> : stores.length === 0 ? (
        <p className="text-gray-500 py-10 text-center">{filter === "Pending" ? t("No applications waiting for review.") : t("No shops.")}</p>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {stores.map(store => (
            <div key={store._id} className="bg-white rounded-2xl border border-gray-200 p-5 space-y-4">
              <div className="flex justify-between items-start gap-3">
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-gray-900 break-words">{store.storeName}</h2>
                  <p className="text-sm text-gray-500">{[store.address.street, store.address.area, store.address.city].filter(Boolean).join(", ")}</p>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${STATUS_STYLE[store.status]}`}>{t(store.status)}</span>
              </div>

              {store.photos.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {store.photos.map(photo => (
                    <a key={photo} href={photo} target="_blank" rel="noopener noreferrer"><img src={photo} alt="" className="w-20 h-20 rounded-xl object-cover" /></a>
                  ))}
                </div>
              )}

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
                <Item label={t("Owner")}>{store.shopkeeper?.name || "—"} {store.shopkeeper && !store.shopkeeper.emailVerified && <span className="text-red-500"> {t("(email unverified)")} </span>}</Item>
                <Item label={t("Owner email")}>{store.shopkeeper?.email}</Item>
                <Item label={t("Shop phone")}><a href={`tel:${store.phone}`} className="text-orange-600">{store.phone}</a></Item>
                <Item label={t("NID")}>{store.nidNumber}</Item>
                <Item label={t("Trade licence")}>{store.tradeLicense || "—"}</Item>
                <Item label={t("Hours")}>{store.openTime}–{store.closeTime}</Item>
                <Item label={t("Delivery")}>{store.deliveryRadiusKm}  {t("km ·")} {money(store.deliveryFee)}  {t("· min")} {money(store.minOrder)}</Item>
                <Item label={t("Location")}>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${store.location.lat},${store.location.lng}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-orange-700 hover:underline"> {t("Open map")} <ExternalLink className="w-3.5 h-3.5" aria-hidden /></a>
                </Item>
                {store.status !== "Pending" && <Item label={t("Products / riders")}>{store.inventoryCount} / {store.riders.length}</Item>}
                {store.rating > 0 && <Item label={t("Rating")}><span className="inline-flex items-center gap-1"><Star className="w-4 h-4 fill-amber-400 text-amber-400" aria-hidden />{store.rating}</span></Item>}
                <Item label={t("Applied")}>{new Date(store.createdAt).toLocaleDateString(locale)}</Item>
              </dl>

              {store.rejectReason && <p className="text-sm bg-gray-50 rounded-xl px-3 py-2 text-gray-600"> {t("Note:")} {store.rejectReason}</p>}

              <div className="flex flex-wrap gap-3">
                {store.status === "Pending" && (
                  <>
                    <button disabled={decide.isPending} onClick={() => decide.mutate({ storeId: store._id, action: "approve" })} className="flex-1 bg-orange-600 text-white px-4 py-2 rounded-xl font-bold disabled:opacity-50"> {t("Approve")} </button>
                    <button disabled={decide.isPending} onClick={() => withReason(store._id, "reject", "Why is this application rejected? (sent to the applicant)")} className="flex-1 bg-red-100 text-red-700 py-2 rounded-xl font-bold disabled:opacity-50"> {t("Reject")} </button>
                  </>
                )}
                {store.status === "Active" && (
                  <button disabled={verify.isPending} onClick={() => verify.mutate({ id: store._id, verified: !store.verified })}
                    className={`px-4 py-2 rounded-xl text-sm font-bold disabled:opacity-50 ${store.verified ? "bg-blue-100 text-blue-700" : "bg-white border text-gray-700"}`}>
                    {store.verified ? t("Verified · remove badge") : t("Mark verified (after a visit)")}
                  </button>
                )}
                {store.status === "Active" && store.usualDeliveryMinutes ? <span className="text-sm text-gray-600 self-center">{t("Usually delivers in")} ~{store.usualDeliveryMinutes} {t("min")}</span> : null}
                {store.status === "Active" && (
                  <button disabled={decide.isPending} onClick={() => withReason(store._id, "suspend", "Reason for suspending (optional, sent to the shopkeeper)")} className="px-4 py-2 rounded-xl text-sm font-bold bg-red-50 text-red-600 disabled:opacity-50"> {t("Suspend")} </button>
                )}
                {store.status === "Suspended" && (
                  <button disabled={decide.isPending} onClick={() => decide.mutate({ storeId: store._id, action: "reactivate" })} className="px-4 py-2 rounded-xl text-sm font-bold bg-green-100 text-green-700 disabled:opacity-50"> {t("Reactivate")} </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-4">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40"> {t("← Prev")} </button>
          <span className="text-sm text-gray-500"> {t(`Page ${page} of ${pages}`)}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40"> {t("Next →")} </button>
        </div>
      )}
    </div>
  );
}

const Item = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="min-w-0">
    <dt className="text-xs text-gray-500">{label}</dt>
    <dd className="text-gray-800 break-words">{children}</dd>
  </div>
);
