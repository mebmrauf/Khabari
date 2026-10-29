"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useT, useMoney, useDates } from "../../i18n";
import { useDialog } from "../ui/DialogProvider";
import { CheckCircle2 } from "lucide-react";

type RiderCash = { riderId: string; name: string; amount: number; orders: number };

export default function CashTab() {
  const money = useMoney();
  const t = useT();
  const dialog = useDialog();
  const [riders, setRiders] = useState<RiderCash[] | null>(null);

  const load = useCallback(() => {
    axiosInstance.get("/api/shopkeeper/cash").then(res => setRiders(res.data.riders)).catch(() => setRiders([]));
  }, []);
  useEffect(() => { load(); }, [load]);

  const settle = async (rider: RiderCash) => {
    if (!await dialog.confirm({ title: t("shop.settle"), message: `${rider.name}: ${money(rider.amount)}`, confirmLabel: t("shop.settle") })) return;
    try {
      const res = await axiosInstance.post("/api/shopkeeper/cash/settle", { riderId: rider.riderId });
      toast.success(res.data.message);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (!riders) return <div className="skeleton h-32 rounded-2xl" />;

  return (
    <div className="space-y-4">
    <KhabariAccount />
    <div className="panel p-5 space-y-4">
      <p className="text-gray-500">{t("shop.cashHint")}</p>
      {riders.length === 0 ? <p className="flex items-center gap-2 text-green-700"><CheckCircle2 className="w-5 h-5" aria-hidden />{t("shop.noCash")}</p> : (
        <ul className="divide-y divide-gray-100">
          {riders.map(r => (
            <li key={r.riderId} className="py-3 flex items-center justify-between gap-3">
              <span><b>{r.name}</b> · {t("shop.ordersCount", { count: r.orders })}</span>
              <span className="flex items-center gap-3">
                <b className="text-lg">{money(r.amount)}</b>
                <button onClick={() => settle(r)} className="btn-primary btn-sm">{t("shop.settle")}</button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
    </div>
  );
}

type LedgerEntry = { _id: string; kind: "order" | "complaint" | "payout"; amount: number; note: string; createdAt: string };

// What Khabari owes the shop for online orders, minus the fees kept from cash orders, complaint refunds and payouts
function KhabariAccount() {
  const money = useMoney();
  const t = useT();
  const dates = useDates();
  const [data, setData] = useState<{ balance: number; entries: LedgerEntry[] } | null>(null);

  useEffect(() => {
    axiosInstance.get("/api/shopkeeper/ledger").then(res => setData(res.data)).catch(() => setData({ balance: 0, entries: [] }));
  }, []);

  if (!data) return <div className="skeleton h-32 rounded-2xl" />;
  return (
    <section className="panel p-5 space-y-3" aria-label={t("shop.account")}>
      <h3 className="font-bold text-stone-900">{t("shop.account")}</h3>
      <p className={`text-2xl font-bold ${data.balance < 0 ? "text-red-700" : "text-green-700"}`}>
        {data.balance < 0 ? t("shop.youOwe", { amount: money(-data.balance) }) : t("shop.khabariOwes", { amount: money(data.balance) })}
      </p>
      <p className="text-sm text-gray-500">{t("shop.accountHint")}</p>
      {data.entries.length > 0 && (
        <ul className="divide-y divide-gray-100 text-sm">
          {data.entries.map(e => (
            <li key={e._id} className="py-2 flex items-center justify-between gap-3">
              <span>{t(`shop.ledger.${e.kind}`)} · {e.note} <span className="text-gray-500">· {dates.date(e.createdAt, { day: "numeric", month: "short" })}</span></span>
              <b className={e.amount < 0 ? "text-red-700" : "text-green-700"}>{e.amount < 0 ? "−" : "+"}{money(Math.abs(e.amount))}</b>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
