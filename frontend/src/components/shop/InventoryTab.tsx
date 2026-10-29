"use client";
import { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { money } from "../../utils/format";
import { useCatalogue, useT } from "../../i18n";
import { useDialog } from "../ui/DialogProvider";
import { Check, Search } from "lucide-react";
import type { Product } from "../../types";
import type { MyShop } from "./types";
import { sizedImage } from "../ui/SafeImage";

type Row = { productId: string; price: string; inStock: boolean };

export default function InventoryTab({ store, onChange }: { store: MyShop; onChange: () => void }) {
  const t = useT();
  const catalogue = useCatalogue();
  const dialog = useDialog();
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Product[]>([]);
  const [saving, setSaving] = useState(false);

  // The inventory reloads after adding or removing a product or pausing the shop. Keep rows the
  // shopkeeper has edited but not saved; take the fresh values for the rest.
  const serverRows = useRef<Record<string, Row>>({});
  useEffect(() => {
    const fresh: Record<string, Row> = Object.fromEntries(store.inventory.map(i => [i.product._id, { productId: i.product._id, price: String(i.price), inStock: i.inStock }]));
    const previous = serverRows.current;
    serverRows.current = fresh;
    queueMicrotask(() => {
      setRows(current => Object.fromEntries(Object.entries(fresh).map(([id, row]) => {
        const mine = current[id];
        const before = previous[id];
        const edited = mine && before && (mine.price !== before.price || mine.inStock !== before.inStock);
        return [id, edited ? mine : row];
      })));
    });
  }, [store.inventory]);

  // Search the catalogue for products to add
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      queueMicrotask(() => setResults([]));
      return;
    }
    const timer = setTimeout(() => {
      axiosInstance.get("/api/product/list", { params: { q: trimmed, limit: 10 } })
        .then(res => setResults(res.data.products))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const sold = new Set(store.inventory.map(i => i.product._id));
  const changed = store.inventory.filter(i => {
    const row = rows[i.product._id];
    return row && (Number(row.price) !== i.price || row.inStock !== i.inStock);
  });

  const addProduct = async (product: Product) => {
    const value = await dialog.prompt({ title: `${t("shop.add")}: ${catalogue.name(product)}`, label: `${t("shop.yourPrice")} (৳ ${t("shop.per")} ${catalogue.unit(product.unit)})`, defaultValue: String(product.price), inputType: "number", required: true, confirmLabel: t("shop.add") });
    if (value === null) return;
    const price = Number(value);
    if (!(price > 0)) return toast.error(t("shop.priceInvalid"));
    try {
      await axiosInstance.put("/api/shopkeeper/inventory/item", { productId: product._id, price, inStock: true });
      toast.success(t("shop.productAdded", { name: catalogue.name(product) }));
      setQuery("");
      onChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const saveAll = async () => {
    const invalid = changed.find(i => !(Number(rows[i.product._id].price) > 0));
    if (invalid) return toast.error(t("shop.checkPrice", { name: catalogue.name(invalid.product) }));
    setSaving(true);
    try {
      await axiosInstance.put("/api/shopkeeper/inventory", {
        items: changed.map(i => ({ productId: i.product._id, price: Number(rows[i.product._id].price), inStock: rows[i.product._id].inStock })),
      });
      toast.success(t("shop.pricesSaved"));
      onChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (product: Product) => {
    if (!await dialog.confirm({ title: `${t("shop.remove")} ${catalogue.name(product)}?`, confirmLabel: t("shop.remove"), danger: true })) return;
    try {
      await axiosInstance.delete("/api/shopkeeper/inventory/item", { data: { productId: product._id } });
      onChange();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="panel p-5">
        <h3 className="font-bold text-stone-900 mb-3">{t("shop.addProduct")}</h3>
        <label className="relative block">
          <span className="sr-only">{t("shop.searchCatalogue")}</span>
          <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
          <input className="input-field !pl-10" value={query} onChange={e => setQuery(e.target.value)} placeholder={t("shop.searchCatalogue")} />
        </label>
        {results.length > 0 && (
          <ul className="mt-3 divide-y divide-gray-100 border border-gray-100 rounded-xl">
            {results.map(p => (
              <li key={p._id} className="flex items-center justify-between gap-3 px-3 py-2">
                <span className="flex items-center gap-3 min-w-0">
                  {p.image?.[0] && <img src={sizedImage(p.image[0], 96)} loading="lazy" alt="" className="w-10 h-10 rounded-lg object-cover" />}
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold truncate">{catalogue.name(p)}</span>
                    <span className="block text-xs text-gray-500">~{money(p.price)} / {catalogue.unit(p.unit)}</span>
                  </span>
                </span>
                {sold.has(p._id)
                  ? <span className="inline-flex items-center gap-1 text-sm text-green-700"><Check className="w-4 h-4" aria-hidden />{t("shop.inStock")}</span>
                  : <button onClick={() => addProduct(p)} className="btn-primary btn-sm">{t("shop.add")}</button>}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="panel overflow-hidden">
        {store.inventory.length === 0 ? (
          <p className="p-8 text-center text-gray-500">{t("shop.noProducts")}</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {store.inventory.map(item => {
              const row = rows[item.product._id];
              if (!row) return null;
              return (
                <li key={item._id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  {item.product.image?.[0] && <img src={sizedImage(item.product.image[0], 96)} loading="lazy" alt="" className="w-10 h-10 rounded-lg object-cover" />}
                  <div className="flex-1 min-w-[8rem]">
                    <p className="font-semibold text-gray-900 text-sm">{catalogue.name(item.product)}</p>
                  </div>
                  <label className="flex items-center gap-1 text-sm">
                    ৳
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={row.price}
                      onChange={e => setRows({ ...rows, [item.product._id]: { ...row, price: e.target.value } })}
                      className="input-field !w-28 !min-h-10 !py-1.5"
                      aria-label={`${t("shop.yourPrice")}: ${catalogue.name(item.product)}`}
                    />
                    <span className="text-gray-500">/ {catalogue.unit(item.product.unit)}</span>
                  </label>
                  <button
                    onClick={() => setRows({ ...rows, [item.product._id]: { ...row, inStock: !row.inStock } })}
                    aria-pressed={row.inStock}
                    className={`btn-sm rounded-full border font-semibold ${row.inStock ? "bg-green-50 border-green-300 text-green-800" : "bg-red-50 border-red-300 text-red-800"}`}
                  >
                    {row.inStock ? t("shop.inStock") : t("shop.outOfStock")}
                  </button>
                  <button onClick={() => remove(item.product)} className="btn-ghost btn-sm text-red-700">{t("shop.remove")}</button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {changed.length > 0 && (
        <div className="sticky bottom-4">
          <button onClick={saveAll} disabled={saving} className="btn-primary btn-lg btn-block shadow-lg">
            {saving ? "..." : `${t("shop.saveAll")} (${changed.length})`}
          </button>
        </div>
      )}
    </div>
  );
}
