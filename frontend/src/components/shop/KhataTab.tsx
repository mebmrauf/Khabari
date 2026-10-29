"use client";
import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { latinDigits, newRequestId } from "../../utils/format";
import { useT, useDates, useMoney } from "../../i18n";
import { Search, NotebookPen } from "lucide-react";


type Customer = { _id: string; name: string; phone: string; user: string | null; balance: number };
type Entry = { _id: string; type: "credit" | "payment"; amount: number; note: string; createdAt: string };

export default function KhataTab() {
  const money = useMoney();
  const t = useT();
  const dates = useDates();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [totalDue, setTotalDue] = useState(0);
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "", email: "" });
  const [selected, setSelected] = useState<Customer | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [entry, setEntry] = useState({ type: "credit" as "credit" | "payment", amount: "", note: "" });
  // One id per entry: if a slow network makes the shopkeeper tap again, the server records it once
  const [requestId, setRequestId] = useState(newRequestId);
  const [saving, setSaving] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(() => {
    axiosInstance.get("/api/shopkeeper/khata").then(res => {
      setCustomers(res.data.customers);
      setTotalDue(res.data.totalDue);
    }).catch(() => {});
  }, []);
  useEffect(() => { load(); }, [load]);

  const open = async (customer: Customer) => {
    setSelected(customer);
    setRequestId(newRequestId());
    const res = await axiosInstance.get(`/api/shopkeeper/khata/${customer._id}`);
    setEntries(res.data.entries);
  };

  const addCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await axiosInstance.post("/api/shopkeeper/khata/customer", newCustomer);
      setNewCustomer({ name: "", phone: "", email: "" });
      load();
      open(res.data.customer);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const record = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || saving) return;
    setSaving(true);
    try {
      const res = await axiosInstance.post("/api/shopkeeper/khata/entry", { customerId: selected._id, type: entry.type, amount: Number(entry.amount), note: entry.note, requestId });
      toast.success(res.data.message);
      setEntry({ ...entry, amount: "", note: "" });
      setRequestId(newRequestId());
      load();
      open(res.data.customer);
    } catch (err) {
      // Keep the same requestId: retrying this entry must not record it twice
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const visible = customers.filter(c => `${c.name} ${c.phone}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      <div className="lg:col-span-2 space-y-4">
        <div className="panel p-5">
          <p className="text-sm text-gray-500">{t("shop.khataHint")}</p>
          <p className="mt-2 text-sm">{t("shop.totalDue")}: <b className="text-xl text-red-600">{money(totalDue)}</b></p>
        </div>
        <form onSubmit={addCustomer} className="panel p-5 space-y-3">
          <h3 className="font-bold text-gray-900">{t("shop.addCustomer")}</h3>
          <input required maxLength={80} value={newCustomer.name} onChange={e => setNewCustomer({ ...newCustomer, name: e.target.value })} placeholder={t("shop.customerName")} aria-label={t("shop.customerName")} className="input-field" />
          <input type="tel" value={newCustomer.phone} onChange={e => setNewCustomer({ ...newCustomer, phone: latinDigits(e.target.value) })} placeholder={t("shop.customerPhone")} aria-label={t("shop.customerPhone")} className="input-field" />
          <input type="email" value={newCustomer.email} onChange={e => setNewCustomer({ ...newCustomer, email: e.target.value })} placeholder={t("shop.customerEmail")} aria-label={t("shop.customerEmail")} className="input-field" />
          <button type="submit" className="btn-secondary btn-block">{t("shop.addCustomer")}</button>
        </form>
        <div className="panel p-3">
          <label className="relative block mb-2">
            <span className="sr-only">{t("shop.searchCustomers")}</span>
            <Search className="w-5 h-5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
            <input value={query} onChange={e => setQuery(e.target.value)} className="input-field !pl-10" />
          </label>
          <ul className="divide-y divide-gray-50 max-h-96 overflow-y-auto">
            {visible.map(c => (
              <li key={c._id}>
                <button onClick={() => open(c)} className={`w-full flex justify-between px-3 py-2.5 text-sm rounded-lg ${selected?._id === c._id ? "bg-orange-50" : "hover:bg-gray-50"}`}>
                  <span className="text-left"><b>{c.name}</b>{c.phone ? <span className="block text-xs text-gray-500">{c.phone}</span> : null}</span>
                  <span className={c.balance > 0 ? "font-bold text-red-600" : "text-gray-500"}>{money(c.balance)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="lg:col-span-3">
        {selected ? (
          <div className="panel p-5 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold text-gray-900">{selected.name}</h3>
                {selected.phone && <a href={`tel:${selected.phone}`} className="text-sm text-orange-600">{selected.phone}</a>}
              </div>
              <p className="text-right"><span className="block text-xs text-gray-500">{t("shop.owes")}</span><b className={`text-2xl ${selected.balance > 0 ? "text-red-600" : "text-gray-700"}`}>{money(selected.balance)}</b></p>
            </div>
            <form onSubmit={record} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <select aria-label={t("shop.entryType")} value={entry.type} onChange={e => { setEntry({ ...entry, type: e.target.value as "credit" | "payment" }); setRequestId(newRequestId()); }} className="input-field sm:col-span-1">
                <option value="credit">{t("shop.credit")}</option>
                <option value="payment">{t("shop.paymentReceived")}</option>
              </select>
              <input required type="number" min="0.01" step="0.01" value={entry.amount} onChange={e => { setEntry({ ...entry, amount: e.target.value }); setRequestId(newRequestId()); }} placeholder={t("shop.amount")} aria-label={t("shop.amount")} className="input-field" />
              <input value={entry.note} maxLength={200} onChange={e => setEntry({ ...entry, note: e.target.value })} placeholder={t("shop.note")} aria-label={t("shop.note")} className="input-field" />
              <button type="submit" disabled={saving} className="btn-primary">{t("shop.record")}</button>
            </form>
            <h4 className="font-semibold text-gray-700">{t("shop.history")}</h4>
            <ul className="divide-y divide-gray-50">
              {entries.map(en => (
                <li key={en._id} className="py-2 flex justify-between text-sm">
                  <span>{dates.date(en.createdAt)} · {en.type === "credit" ? t("shop.credit") : t("shop.paymentReceived")}{en.note ? ` · ${en.note}` : ""}</span>
                  <span className={en.type === "credit" ? "text-red-600 font-semibold" : "text-green-600 font-semibold"}>{en.type === "credit" ? "+" : "−"}{money(en.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="panel border-dashed p-10 flex flex-col items-center text-center text-gray-500"><NotebookPen className="w-10 h-10 mb-2" aria-hidden />{t("shop.khataHint")}</div>
        )}
      </div>
    </div>
  );
}
