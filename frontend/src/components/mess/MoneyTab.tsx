"use client";
import { useContext, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { ShoppingBasket, Receipt, Wallet, Trash2, PackageCheck, Plus } from "lucide-react";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useT, useLang, formatDate, useMoney } from "../../i18n";
import Modal from "../ui/Modal";
import { useDialog } from "../ui/DialogProvider";
import { dayKey, parseDayKey, type EntryKind, type MonthData } from "./types";

const KIND_ICON = { bazar: ShoppingBasket, shared: Receipt, deposit: Wallet };

type ImportableOrder = { _id: string; storeName: string; amount: number; itemCount: number; deliveredAt: string };

export default function MoneyTab({ data, month, onChange }: { data: MonthData; month: string; onChange: () => void }) {
  const money = useMoney();
  const t = useT();
  const lang = useLang();
  const dialog = useDialog();
  const { user } = useContext(ShopContext)!;
  const { mess } = data;
  const isManager = mess.me.isManager;
  const today = dayKey(new Date());
  const defaultDay = today.startsWith(month) ? today : `${month}-01`;

  const kinds: EntryKind[] = isManager ? ["bazar", "shared", "deposit"] : ["bazar", "shared"];
  const [kind, setKind] = useState<EntryKind>("bazar");
  const [form, setForm] = useState({ amount: "", day: defaultDay, note: "", paidBy: "" });
  const [saving, setSaving] = useState(false);
  const [showOrders, setShowOrders] = useState(false);

  const memberName = (id: string | null) => mess.members.find(m => m._id === id)?.name;
  const activeMembers = mess.members.filter(m => m.active);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axiosInstance.post("/api/mess/entries", {
        kind,
        amount: Number(form.amount),
        day: form.day,
        note: form.note,
        paidBy: isManager ? form.paidBy : mess.me.memberId,
      });
      toast.success(t("mess.saved"));
      setForm({ ...form, amount: "", note: "" });
      onChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    if (!(await dialog.confirm({ title: t("mess.deleteConfirm"), confirmLabel: t("mess.delete"), danger: true }))) return;
    try {
      await axiosInstance.delete(`/api/mess/entries/${id}`);
      toast.success(t("mess.deleted"));
      onChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const chooseKind = (next: EntryKind) => {
    setKind(next);
    // A deposit always comes from a member; spending defaults to the fund for managers
    setForm(f => ({ ...f, paidBy: next === "deposit" ? (f.paidBy || activeMembers[0]?._id || "") : f.paidBy }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 items-start">
      <div className="lg:col-span-2 space-y-4 lg:sticky lg:top-24">
        <form onSubmit={submit} className="panel p-5 space-y-4">
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${kinds.length}, minmax(0, 1fr))` }} role="radiogroup" aria-label={t("mess.add")}>
            {kinds.map(k => {
              const Icon = KIND_ICON[k];
              return (
                <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => chooseKind(k)}
                  className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-sm font-semibold ${kind === k ? "border-orange-600 bg-orange-50 text-orange-800" : "border-stone-200 bg-white text-stone-700 hover:border-orange-300"}`}>
                  <Icon className="w-5 h-5" aria-hidden />{t(`mess.kind.${k}`)}
                </button>
              );
            })}
          </div>
          <p className="text-sm text-gray-500 -mt-1">{t(`mess.kindHint.${kind}`)}</p>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="field-label">{t("mess.amount")}</span>
              <input required type="number" inputMode="decimal" min="0.01" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="input-field" />
            </label>
            <label className="block">
              <span className="field-label">{t("mess.date")}</span>
              <input required type="date" max={today} value={form.day} onChange={e => setForm({ ...form, day: e.target.value })} className="input-field" />
            </label>
          </div>

          {isManager ? (
            <label className="block">
              <span className="field-label">{kind === "deposit" ? t("mess.depositBy") : t("mess.paidBy")}</span>
              <select value={form.paidBy} onChange={e => setForm({ ...form, paidBy: e.target.value })} className="input-field" required={kind === "deposit"}>
                {kind !== "deposit" && <option value="">{t("mess.fund")}</option>}
                {activeMembers.map(m => <option key={m._id} value={m._id}>{m.name}{m._id === mess.me.memberId ? ` (${t("mess.you")})` : ""}</option>)}
              </select>
            </label>
          ) : (
            <p className="text-sm text-gray-500 bg-stone-50 rounded-xl px-3 py-2">{t("mess.paidByYouHint")}</p>
          )}

          <label className="block">
            <span className="field-label">{t("mess.note")}</span>
            <input maxLength={200} value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} placeholder={t(`mess.notePlaceholder.${kind}`)} className="input-field" />
          </label>

          <button type="submit" disabled={saving} className="btn-primary btn-block"><Plus className="w-5 h-5" aria-hidden />{t("mess.add")}</button>
        </form>

        <button onClick={() => setShowOrders(true)} className="btn-secondary btn-block"><PackageCheck className="w-5 h-5" aria-hidden />{t("mess.fromOrders")}</button>
      </div>

      <section className="lg:col-span-3">
        <h2 className="text-lg font-bold text-stone-900 mb-3">{t("mess.entries")}</h2>
        {data.entries.length === 0 ? (
          <p className="panel p-6 text-center text-gray-500">{t("mess.noEntries")}</p>
        ) : (
          <ul className="panel divide-y divide-stone-100">
            {data.entries.map(entry => {
              const Icon = KIND_ICON[entry.kind];
              const payer = memberName(entry.paidBy);
              const canDelete = isManager || entry.createdBy === user?._id;
              return (
                <li key={entry._id} className="flex items-center gap-3 px-4 py-3">
                  <span className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${entry.kind === "deposit" ? "bg-green-50 text-green-700" : "bg-orange-50 text-orange-600"}`}>
                    <Icon className="w-5 h-5" aria-hidden />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-stone-900 truncate">{entry.note || t(`mess.kind.${entry.kind}`)}</p>
                    <p className="text-sm text-gray-500 truncate">
                      {formatDate(lang, parseDayKey(entry.day), { day: "numeric", month: "short" })} · {t(`mess.kind.${entry.kind}`)} · {payer ?? t("mess.fromFund")}
                    </p>
                  </div>
                  <span className={`font-bold flex-shrink-0 ${entry.kind === "deposit" ? "text-green-700" : "text-stone-900"}`}>{money(entry.amount)}</span>
                  {canDelete && (
                    <button onClick={() => remove(entry._id)} className="btn-ghost btn-sm !px-2 text-gray-500 hover:text-red-700" aria-label={`${t("mess.delete")}: ${entry.note || t(`mess.kind.${entry.kind}`)}`}>
                      <Trash2 className="w-4 h-4" aria-hidden />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {showOrders && <OrdersModal onClose={() => setShowOrders(false)} onAdded={onChange} />}
    </div>
  );
}

function OrdersModal({ onClose, onAdded }: { onClose: () => void; onAdded: () => void }) {
  const money = useMoney();
  const t = useT();
  const lang = useLang();
  const [adding, setAdding] = useState<string | null>(null);
  const { data: orders, isLoading, refetch } = useQuery({
    queryKey: ["messOrders"],
    queryFn: async () => (await axiosInstance.get("/api/mess/orders")).data.orders as ImportableOrder[],
  });

  const add = async (order: ImportableOrder) => {
    setAdding(order._id);
    try {
      // Counted on the day it was delivered
      await axiosInstance.post("/api/mess/orders", { orderId: order._id, day: dayKey(new Date(order.deliveredAt)) });
      toast.success(t("mess.addedToBazar"));
      refetch();
      onAdded();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setAdding(null);
    }
  };

  return (
    <Modal title={t("mess.fromOrdersTitle")} description={t("mess.fromOrdersHint")} onClose={onClose}>
      {isLoading ? (
        <div className="skeleton h-32 rounded-xl" />
      ) : !orders?.length ? (
        <p className="text-gray-500 py-6 text-center">{t("mess.noOrders")}</p>
      ) : (
        <ul className="divide-y divide-stone-100 -mx-1">
          {orders.map(order => (
            <li key={order._id} className="flex items-center justify-between gap-3 px-1 py-3">
              <div className="min-w-0">
                <p className="font-semibold text-stone-900 truncate">{order.storeName}</p>
                <p className="text-sm text-gray-500">{formatDate(lang, order.deliveredAt)} · {t("mess.orderItems", { count: order.itemCount })}</p>
              </div>
              <div className="flex items-center gap-3 flex-shrink-0">
                <span className="font-bold text-stone-900">{money(order.amount)}</span>
                <button onClick={() => add(order)} disabled={adding !== null} className="btn-primary btn-sm">{t("mess.add")}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
