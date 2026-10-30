"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { useT, useLocale } from "../../i18n";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage, shortId } from "../../utils/errors";
import { money } from "../../types";

type Complaint = {
  _id: string;
  reason: string;
  note: string;
  photo: string;
  refundTo: string;
  status: "Open" | "Shop replied" | "Resolved" | "Rejected";
  shopReply: string;
  adminNote: string;
  refundAmount: number;
  resolvedBy: string;
  createdAt: string;
  order: { _id: string; totalAmount: number; paymentMethod: "COD" | "Online"; paymentStatus: string };
  store: { storeName: string; phone?: string } | null;
  user: { name: string; email: string; phone?: string } | null;
};

type ShopStat = { _id: string; store: { storeName: string; phone?: string } | null; complaints: number; answered: number; late: number; replyMinutes: number | null; refunded: number };

const REASONS: Record<string, string> = {
  missing: "Something is missing", damaged: "Damaged or spoiled", wrong: "Wrong item", quality: "Poor quality or not fresh", other: "Something else",
};
const FILTERS = [["", "Waiting for a decision"], ["Resolved", "Refunded"], ["Rejected", "Closed without refund"]] as const;
// The shop is asked to reply within an hour; after that the admin steps in
const OVERDUE_MS = 60 * 60 * 1000;

export default function Complaints() {
  const t = useT();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [form, setForm] = useState<Record<string, { amount: string; note: string }>>({});

  // Overdue is judged at the time the list was loaded
  const { data, isLoading, isError, error, dataUpdatedAt } = useQuery({
    queryKey: ["adminComplaints", status, page],
    queryFn: async () => (await axiosInstance.get("/api/admin/complaints", { params: { status: status || undefined, page } })).data as { complaints: Complaint[]; pagination: { pages: number } },
  });

  const { data: shopStats } = useQuery({
    queryKey: ["adminComplaintShops"],
    queryFn: async () => (await axiosInstance.get("/api/admin/complaints/shops")).data as { shops: ShopStat[] },
  });

  const decide = useMutation({
    mutationFn: async (body: { complaintId: string; refundAmount: number; reply: string }) => (await axiosInstance.put("/api/admin/complaint", body)).data,
    onSuccess: (res) => { toast.success(res.message); queryClient.invalidateQueries({ queryKey: ["adminComplaints"] }); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  if (isLoading) return <p className="p-8 text-gray-500">{t("Loading...")}</p>;
  if (isError) return <p className="p-8 text-red-700">{getErrorMessage(error)}</p>;
  const pages = data?.pagination.pages || 1;

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900">{t("Complaints")}</h1>
      <p className="text-gray-500 mt-1 mb-4">{t("Problems customers reported after delivery. A refund you agree is added to the order's refund due; send it from Orders.")}</p>
      <div className="flex gap-2 overflow-x-auto pb-1 mb-6">
        {FILTERS.map(([value, label]) => (
          <button key={value} onClick={() => { setStatus(value); setPage(1); }} aria-pressed={status === value}
            className={`px-4 py-2 rounded-full border text-sm font-semibold whitespace-nowrap ${status === value ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-700"}`}>{t(label)}</button>
        ))}
      </div>
      {!!shopStats?.shops.length && (
        <details className="bg-white rounded-2xl border border-gray-200 p-4 mb-6 text-sm">
          <summary className="font-semibold text-gray-900 cursor-pointer">{t("How shops answer complaints (last 90 days)")}</summary>
          <div className="overflow-x-auto mt-3">
            <table className="w-full text-left">
              <thead className="text-gray-600"><tr><th className="py-1 pr-3">{t("Shop")}</th><th className="pr-3">{t("Complaints")}</th><th className="pr-3">{t("Late replies (over 1 hour)")}</th><th className="pr-3">{t("Average reply")}</th><th>{t("Refunded")}</th></tr></thead>
              <tbody>
                {shopStats.shops.map(s => (
                  <tr key={s._id} className="border-t border-gray-100">
                    <td className="py-1.5 pr-3">{s.store?.storeName || "—"}{s.store?.phone ? ` · ${s.store.phone}` : ""}</td>
                    <td className="pr-3">{s.complaints}</td>
                    <td className={`pr-3 ${s.late ? "text-red-700 font-semibold" : ""}`}>{s.late}</td>
                    <td className="pr-3">{s.replyMinutes === null ? "—" : `${s.replyMinutes} ${t("min")}`}</td>
                    <td>{money(s.refunded)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
      {data?.complaints.length ? (
        <ul className="space-y-4">
          {data.complaints.map(c => {
            const f = form[c._id] || { amount: "", note: "" };
            const set = (patch: Partial<typeof f>) => setForm({ ...form, [c._id]: { ...f, ...patch } });
            const overdue = c.status === "Open" && dataUpdatedAt - new Date(c.createdAt).getTime() > OVERDUE_MS;
            const open = c.status === "Open" || c.status === "Shop replied";
            return (
              <li key={c._id} className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 text-sm space-y-2 [overflow-wrap:anywhere]">
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="font-bold text-gray-900">{shortId(c.order._id)} · {t(REASONS[c.reason] || c.reason)}</p>
                  <p className="text-gray-600">{new Date(c.createdAt).toLocaleString(locale)} · <span className={overdue ? "text-red-700 font-semibold" : ""}>{t(c.status)}{overdue ? ` · ${t("Shop hasn't replied")}` : ""}</span></p>
                </div>
                <p className="text-gray-700">{t("Customer")}: {c.user?.name} · {c.user?.email}{c.user?.phone ? ` · ${c.user.phone}` : ""}</p>
                <p className="text-gray-700">{t("Shop")}: {c.store?.storeName}{c.store?.phone ? ` · ${c.store.phone}` : ""}</p>
                <p className="text-gray-700">{t("Order total")}: {money(c.order.totalAmount)} · {c.order.paymentMethod === "COD" ? t("Cash on delivery") : t("Online")}{c.refundTo ? ` · ${t("Refund by bKash/Nagad to")} ${c.refundTo}` : ""}</p>
                {c.note && <p className="text-gray-900">“{c.note}”</p>}
                {c.photo && <a href={c.photo} target="_blank" rel="noreferrer"><img src={c.photo} alt={t("Customer's photo")} className="w-40 h-40 object-cover rounded-xl" /></a>}
                {c.shopReply && <p className="text-gray-700"><b>{t("Shop's reply")}:</b> {c.shopReply}</p>}
                {c.adminNote && <p className="text-gray-700"><b>{t("Your note")}:</b> {c.adminNote}</p>}
                {c.status === "Resolved" && <p className="text-green-700 font-semibold">{t("Refund agreed")}: {money(c.refundAmount)} ({t(c.resolvedBy === "shop" ? "by the shop" : "by admin")})</p>}
                {open && (
                  <div className="flex flex-wrap items-end gap-2 pt-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-gray-600">{t("Refund amount")}</span>
                      <input inputMode="decimal" value={f.amount} onChange={e => set({ amount: e.target.value })} className="border rounded-lg px-3 py-2 w-28" />
                    </label>
                    <label className="flex flex-col gap-1 flex-1 min-w-48">
                      <span className="text-gray-600">{t("Note to the customer")}</span>
                      <input value={f.note} onChange={e => set({ note: e.target.value })} maxLength={500} className="border rounded-lg px-3 py-2" />
                    </label>
                    <button disabled={decide.isPending || !(Number(f.amount) > 0)} onClick={() => decide.mutate({ complaintId: c._id, refundAmount: Number(f.amount), reply: f.note.trim() })}
                      className="px-4 py-2 rounded-lg bg-orange-600 text-white font-semibold disabled:opacity-40">{t("Refund")}</button>
                    <button disabled={decide.isPending} onClick={() => decide.mutate({ complaintId: c._id, refundAmount: 0, reply: f.note.trim() })}
                      className="px-4 py-2 rounded-lg border bg-white font-semibold disabled:opacity-40">{t("Close without refund")}</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-gray-500">{t("No complaints here.")}</p>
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
