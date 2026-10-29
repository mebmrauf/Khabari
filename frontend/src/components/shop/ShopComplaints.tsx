"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import { MessageSquareWarning } from "lucide-react";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { latinDigits, shortId } from "../../utils/format";
import { useDates, useT, useMoney } from "../../i18n";
import SafeImage from "../ui/SafeImage";
import type { Complaint, Order } from "../../types";

type ShopComplaint = Complaint & { note: string; photo: string; order: Pick<Order, "_id" | "totalAmount" | "paymentMethod" | "address"> };

// Problems customers reported that the shop still has to answer: refund now, or reply and let Khabari decide
export default function ShopComplaints({ refreshKey }: { refreshKey: number }) {
  const money = useMoney();
  const t = useT();
  const dates = useDates();
  const [complaints, setComplaints] = useState<ShopComplaint[]>([]);
  const [reply, setReply] = useState<Record<string, { text: string; amount: string }>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    axiosInstance.get("/api/shopkeeper/complaints", { params: { status: "open" } })
      .then(res => setComplaints(res.data.complaints))
      .catch(err => toast.error(getErrorMessage(err)));
  }, []);
  useEffect(() => { queueMicrotask(load); }, [load, refreshKey]);

  const send = async (c: ShopComplaint, refund: boolean) => {
    const r = reply[c._id] || { text: "", amount: "" };
    setBusy(c._id);
    try {
      const res = await axiosInstance.put("/api/shopkeeper/complaints/reply", {
        complaintId: c._id, reply: r.text.trim(), refundAmount: refund ? Number(latinDigits(r.amount)) || 0 : 0,
      });
      toast.success(res.data.message);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  if (complaints.length === 0) return null;
  return (
    <section className="panel p-4 sm:p-5 !border-amber-400 ring-1 ring-amber-400 space-y-4" aria-label={t("shop.complaints")}>
      <h3 className="flex items-center gap-2 font-bold text-stone-900"><MessageSquareWarning className="w-5 h-5 text-amber-600" aria-hidden />{t("shop.complaints")}</h3>
      {complaints.map(c => {
        const r = reply[c._id] || { text: "", amount: "" };
        const set = (patch: Partial<typeof r>) => setReply({ ...reply, [c._id]: { ...r, ...patch } });
        return (
          <div key={c._id} className="border-t border-stone-100 pt-3 space-y-2 text-sm">
            <p><b>{shortId(c.order._id)}</b> · {c.order.address.fullName} · {money(c.order.totalAmount)} · {dates.dateTime(c.createdAt)}</p>
            <p className="font-semibold text-amber-800">{t(`orders.reason.${c.reason}`)}</p>
            {c.note && <p className="text-stone-700">{c.note}</p>}
            {c.photo && <a href={c.photo} target="_blank" rel="noreferrer"><SafeImage essential src={c.photo} alt={t("shop.complaintPhoto")} width={320} className="w-32 h-32 object-cover rounded-xl" /></a>}
            <textarea value={r.text} onChange={e => set({ text: e.target.value })} maxLength={500} rows={2} placeholder={t("shop.complaintReply")} aria-label={t("shop.complaintReply")} className="input-field" />
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5">
                <span>{t("shop.refundAmount")} ৳</span>
                <input inputMode="decimal" value={r.amount} onChange={e => set({ amount: e.target.value })} className="input-field !w-24 !min-h-10 !py-1.5" />
              </label>
              <button disabled={busy === c._id || !(Number(latinDigits(r.amount)) > 0)} onClick={() => send(c, true)} className="btn-primary">{t("shop.refund")}</button>
              <button disabled={busy === c._id || !r.text.trim()} onClick={() => send(c, false)} className="btn-secondary">{t("shop.replyOnly")}</button>
            </div>
          </div>
        );
      })}
    </section>
  );
}
