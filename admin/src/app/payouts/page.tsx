"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { useT, useLocale } from "../../i18n";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { money } from "../../types";

type ShopBalance = { _id: string; storeName: string; phone: string; balance: number; status: string };
type Entry = { _id: string; kind: "order" | "complaint" | "payout"; amount: number; note: string; createdAt: string };

const KIND: Record<Entry["kind"], string> = { order: "Order", complaint: "Complaint refund", payout: "Payment" };

// Money between Khabari and each shop: what Khabari owes for online orders, minus fees shops kept from cash
// orders and complaint refunds. Payments made outside the app (bKash, bank) are recorded here.
export default function Payouts() {
  const t = useT();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState({ amount: "", note: "" });

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["adminPayouts", page],
    queryFn: async () => (await axiosInstance.get("/api/admin/payouts", { params: { page } })).data as { stores: ShopBalance[]; pagination: { pages: number } },
  });
  const statement = useQuery({
    queryKey: ["adminPayoutEntries", open],
    enabled: !!open,
    queryFn: async () => (await axiosInstance.get(`/api/admin/payouts/${open}`)).data as { entries: Entry[] },
  });

  const record = useMutation({
    mutationFn: async (body: { storeId: string; direction: "paid" | "received"; amount: number; note: string }) => (await axiosInstance.post("/api/admin/payouts", body)).data,
    onSuccess: (res) => {
      toast.success(res.message);
      setForm({ amount: "", note: "" });
      queryClient.invalidateQueries({ queryKey: ["adminPayouts"] });
      queryClient.invalidateQueries({ queryKey: ["adminPayoutEntries"] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isLoading) return <p className="p-8 text-gray-500">{t("Loading...")}</p>;
  if (isError) return <p className="p-8 text-red-700">{getErrorMessage(error)}</p>;
  const pages = data?.pagination.pages || 1;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900">{t("Shop payouts")}</h1>
      <p className="text-gray-500 mt-1 mb-6">{t("Online orders: Khabari owes the shop its items and delivery fee. Cash orders: the shop owes Khabari the service fee. Complaint refunds come off the shop's balance. Record every payment you send or receive.")}</p>
      {data?.stores.length ? (
        <ul className="space-y-3">
          {data.stores.map(s => {
            const owesShop = s.balance > 0;
            return (
              <li key={s._id} className="bg-white rounded-2xl border border-gray-200 p-4 text-sm [overflow-wrap:anywhere]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-bold text-gray-900">{s.storeName}</p>
                    <p className="text-gray-600">{s.phone}{s.status !== "Active" ? ` · ${t(s.status)}` : ""}</p>
                  </div>
                  <div className="text-right">
                    <p className={`text-lg font-bold ${owesShop ? "text-red-700" : "text-green-700"}`}>{money(Math.abs(s.balance))}</p>
                    <p className="text-gray-600">{owesShop ? t("Khabari owes the shop") : t("The shop owes Khabari")}</p>
                  </div>
                </div>
                <button onClick={() => { setOpen(open === s._id ? null : s._id); setForm({ amount: String(Math.abs(s.balance)), note: "" }); }} className="mt-2 font-semibold text-orange-700">
                  {open === s._id ? t("Close") : owesShop ? t("Record payment to the shop") : t("Record payment from the shop")}
                </button>
                {open === s._id && (
                  <div className="mt-3 space-y-3">
                    <div className="flex flex-wrap items-end gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="text-gray-600">{t("Amount")}</span>
                        <input inputMode="decimal" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="border rounded-lg px-3 py-2 w-32" />
                      </label>
                      <label className="flex flex-col gap-1 flex-1 min-w-48">
                        <span className="text-gray-600">{t("Reference (bKash TrxID or bank)")}</span>
                        <input value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} maxLength={200} className="border rounded-lg px-3 py-2" />
                      </label>
                      <button disabled={record.isPending || !(Number(form.amount) > 0) || !form.note.trim()}
                        onClick={() => record.mutate({ storeId: s._id, direction: owesShop ? "paid" : "received", amount: Number(form.amount), note: form.note.trim() })}
                        className="px-4 py-2 rounded-lg bg-orange-600 text-white font-semibold disabled:opacity-40">{t("Record")}</button>
                    </div>
                    <ul className="divide-y divide-gray-100">
                      {statement.data?.entries.map(e => (
                        <li key={e._id} className="py-1.5 flex justify-between gap-3">
                          <span>{t(KIND[e.kind])} · {e.note} <span className="text-gray-500">· {new Date(e.createdAt).toLocaleDateString(locale)}</span></span>
                          <b className={e.amount < 0 ? "text-red-700" : "text-green-700"}>{e.amount < 0 ? "−" : "+"}{money(Math.abs(e.amount))}</b>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-gray-500">{t("All shops are settled.")}</p>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 mt-6">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40">{t("← Prev")}</button>
          <span className="text-sm text-gray-600">{page} / {pages}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40">{t("Next →")}</button>
        </div>
      )}
    </div>
  );
}
