"use client";
import { useT, useCatalogue } from "../../i18n";
import { useContext, useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { ShopContext } from "../../context/ShopContext";
import { PRODUCT_UNITS, type Category, type Product } from "../../types";
import { useDialog } from "../../components/ui/DialogProvider";

const IMAGE_FIELDS = ["image1", "image2", "image3", "image4"] as const;

type FormState = {
  id?: string;
  name: string;
  nameBn: string;
  description: string;
  descriptionBn: string;
  price: string;
  unit: string;
  category: string;
  subCategory: string;
  bestseller: boolean;
  aliases: string; // comma-separated other names used in recipes
  images: (File | null)[];
  existingImages: string[];
};

const EMPTY_FORM: FormState = {
  name: "", nameBn: "", description: "", descriptionBn: "", price: "", unit: "kg", category: "", subCategory: "", bestseller: false, aliases: "", images: [null, null, null, null], existingImages: [],
};

export default function Products() {
  const t = useT();
  const name = useCatalogue();
  const queryClient = useQueryClient();
  const { currency } = useContext(ShopContext)!;
  const dialog = useDialog();
  const [form, setForm] = useState<FormState | null>(null);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  // The navbar's "Add Product" link opens the form via ?add=1
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("add")) {
      queueMicrotask(() => setForm(EMPTY_FORM));
    }
  }, []);

  // Searched and paged on the server: loading everything and filtering here silently hid products past 500
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    const timer = setTimeout(() => { setQuery(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ["adminProducts", query, categoryFilter, page],
    queryFn: async () => (await axiosInstance.get("/api/product/list", { params: { q: query || undefined, category: categoryFilter || undefined, page, limit: 50 } })).data as { products: Product[]; pagination: { pages: number; total: number } },
  });
  const visible = data?.products || [];
  const pages = data?.pagination.pages || 1;

  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await axiosInstance.get("/api/category/list")).data.categories as Category[],
  });


  const categoryName = (value: string) => (() => { const category = categories.find(c => c.value === value); return category ? name(category) : value; })();

  const save = useMutation({
    mutationFn: async (state: FormState) => {
      const data = new FormData();
      if (state.id) data.append("id", state.id);
      data.append("name", state.name);
      data.append("nameBn", state.nameBn);
      data.append("description", state.description);
      data.append("descriptionBn", state.descriptionBn);
      data.append("price", state.price);
      data.append("unit", state.unit);
      data.append("category", state.category);
      data.append("subCategory", state.subCategory);
      data.append("bestseller", String(state.bestseller));
      data.append("aliases", JSON.stringify(state.aliases.split(",").map(q => q.trim()).filter(Boolean)));
      state.images.forEach((file, i) => file && data.append(IMAGE_FIELDS[i], file));
      return (await axiosInstance.post(state.id ? "/api/product/update" : "/api/product/add", data, { timeout: 60000 })).data;
    },
    onSuccess: (data) => {
      toast.success(data.message);
      setForm(null);
      queryClient.invalidateQueries({ queryKey: ["adminProducts"] });
    },
    onError: (err) => toast.error(getErrorMessage(err, "Failed to save product")),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => (await axiosInstance.post("/api/product/remove", { id })).data,
    onSuccess: (data) => {
      toast.success(data.message);
      queryClient.invalidateQueries({ queryKey: ["adminProducts"] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const editProduct = (p: Product) => setForm({
    id: p._id,
    name: p.name,
    nameBn: p.nameBn || "",
    description: p.description,
    descriptionBn: p.descriptionBn || "",
    price: String(p.price),
    unit: p.unit || "pcs",
    category: p.category,
    subCategory: p.subCategory,
    bestseller: Boolean(p.bestseller),
    aliases: (p.aliases || []).join(", "),
    images: [null, null, null, null],
    existingImages: p.image || [],
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.id && !form.images.some(Boolean)) return toast.error(t("Add at least one image"));
    save.mutate(form);
  };

  const subCategories = categories.find(c => c.value === form?.category)?.subCategories || [];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-gray-900"> {t("Products")} <span className="text-gray-500 text-lg">({data?.pagination.total ?? 0})</span></h1>
        <button onClick={() => setForm(EMPTY_FORM)} className="btn-primary"> {t("+ Add Product")} </button>
      </div>

      <div className="flex flex-wrap gap-3 mb-6">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder={t("Search products...")} className="input-field sm:max-w-xs" />
        <select value={categoryFilter} onChange={e => { setCategoryFilter(e.target.value); setPage(1); }} className="input-field sm:max-w-xs">
          <option value=""> {t("All categories")} </option>
          {categories.map(c => <option key={c._id} value={c.value}>{name(c)}</option>)}
        </select>
      </div>

      {isLoading ? <p className="text-gray-500"> {t("Loading products...")} </p> : isError ? <p className="text-red-700">{getErrorMessage(error)}</p> : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-x-auto">
          <table className="stack-table w-full text-left text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 font-semibold text-gray-600">
              <tr>
                <th className="p-4"> {t("Product")} </th>
                <th className="p-4"> {t("Category")} </th>
                <th className="p-4"> {t("Price")} </th>
                <th className="p-4"> {t("Also called")} </th>
                <th className="p-4"> {t("Actions")} </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {visible.map(p => (
                <tr key={p._id} className="hover:bg-gray-50">
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      {p.image[0] && <img src={p.image[0]} alt="" className="w-12 h-12 rounded-lg object-cover" />}
                      <div>
                        <p className="font-bold text-gray-800">{name(p)}</p>
                        {p.bestseller && <span className="badge badge-orange mt-0.5"> {t("Popular")} </span>}
                      </div>
                    </div>
                  </td>
                  <td data-label={t("Category")} className="p-4 text-gray-600"><span>{categoryName(p.category)}<br /><span className="text-xs text-gray-500">{(() => { const sub = categories.find(c => c.value === p.category)?.subCategories.find(s => s.value === p.subCategory); return sub ? name(sub) : p.subCategory; })()}</span></span></td>
                  <td data-label={t("Price")} className="p-4 font-semibold">~{currency}{p.price} / {t(p.unit)}</td>
                  <td data-label={t("Also called")} className="p-4 text-gray-600">{(p.aliases || []).join(", ") || "—"}</td>
                  <td className="p-4 space-x-3 whitespace-nowrap">
                    <button onClick={() => editProduct(p)} className="text-blue-600 font-bold hover:underline"> {t("Edit")} </button>
                    <button
                      onClick={async () => { if (await dialog.confirm({ title: t(`Delete ${name(p)}?`), message: t("It will also be removed from every shop that sells it."), confirmLabel: t("Delete"), danger: true })) remove.mutate(p._id); }}
                      className="text-red-500 font-bold hover:underline"
                    > {t("Delete")} </button>
                  </td>
                </tr>
              ))}
              {visible.length === 0 && <tr><td colSpan={5} className="p-10 text-center text-gray-500"> {t("No products found.")} </td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {pages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-4">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40"> {t("← Prev")} </button>
          <span className="text-sm text-gray-500"> {t(`Page ${page} of ${pages}`)}</span>
          <button disabled={page >= pages} onClick={() => setPage(page + 1)} className="px-4 py-2 rounded-lg border bg-white disabled:opacity-40"> {t("Next →")} </button>
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" onClick={() => setForm(null)}>
          <form onSubmit={submit} onClick={e => e.stopPropagation()} className="bg-white rounded-3xl w-full max-w-2xl p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <h2 className="text-xl font-bold text-gray-900">{form.id ? t("Edit product") : t("Add product")}</h2>

            <div>
              <p className="text-xs font-semibold text-gray-600 mb-2"> {t("Images")} {form.id ? t("(upload new ones to replace the current images)") : t("(at least one)")}</p>
              <div className="flex gap-3">
                {IMAGE_FIELDS.map((field, i) => {
                  const file = form.images[i];
                  const preview = file ? URL.createObjectURL(file) : form.existingImages[i];
                  return (
                    <label key={field} className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-300 flex items-center justify-center overflow-hidden cursor-pointer hover:border-orange-400">
                      {preview ? <img src={preview} alt="" className="w-full h-full object-cover" /> : <span className="text-gray-500 text-2xl">+</span>}
                      <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" hidden onChange={e => {
                        const picked = e.target.files?.[0] || null;
                        if (picked && picked.size > 5 * 1024 * 1024) return toast.error(t("Images must be 5 MB or smaller"));
                        setForm({ ...form, images: form.images.map((f, j) => j === i ? picked : f) });
                      }} />
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input required maxLength={120} className="input-field" placeholder={t("Product name (English)")} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
              <input maxLength={120} className="input-field" placeholder="বাংলা নাম" value={form.nameBn} onChange={e => setForm({ ...form, nameBn: e.target.value })} />
            </div>
            <textarea required maxLength={2000} rows={3} className="input-field resize-none" placeholder={t("Description")} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />

            <textarea maxLength={2000} rows={3} lang="bn" className="input-field resize-none" placeholder={t("Description (Bangla)")} value={form.descriptionBn} onChange={e => setForm({ ...form, descriptionBn: e.target.value })} />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select required className="input-field" value={form.category} onChange={e => setForm({ ...form, category: e.target.value, subCategory: "" })}>
                <option value=""> {t("Category")} </option>
                {categories.map(c => <option key={c._id} value={c.value}>{name(c)}</option>)}
              </select>
              <select required className="input-field" value={form.subCategory} onChange={e => setForm({ ...form, subCategory: e.target.value })} disabled={!form.category}>
                <option value=""> {t("Sub-category")} </option>
                {subCategories.map(s => <option key={s.value} value={s.value}>{name(s)}</option>)}
              </select>
              <div className="flex gap-2">
                <input required type="number" min="0.01" step="0.01" className="input-field" placeholder={t(`Typical ${currency}`)} value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} />
                <select className="input-field !w-24" value={form.unit} onChange={e => setForm({ ...form, unit: e.target.value })}>
                  {PRODUCT_UNITS.map(u => <option key={u} value={u}>/{t(u)}</option>)}
                </select>
              </div>
            </div>
            <p className="text-xs text-gray-500 -mt-2"> {t("Shops set their own price per unit. The typical price is shown to customers before they pick a shop.")} </p>

            <div>
              <input className="input-field" placeholder={t("Other names, comma-separated (e.g. chal, rice)")} value={form.aliases} onChange={e => setForm({ ...form, aliases: e.target.value })} />
              <p className="text-xs text-gray-500 mt-1"> {t("Used to match recipe ingredients to this product for bazar lists.")} </p>
            </div>

            <label className="flex items-center gap-2 text-sm font-semibold text-gray-700">
              <input type="checkbox" checked={form.bestseller} onChange={e => setForm({ ...form, bestseller: e.target.checked })} className="accent-orange-600 w-4 h-4" />
               {t("Show as Popular")} </label>

            {categories.length === 0 && <p className="text-sm text-red-500"> {t("Create a category first on the Categories page.")} </p>}

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setForm(null)} className="px-4 py-2 text-gray-500 font-bold"> {t("Cancel")} </button>
              <button type="submit" disabled={save.isPending} className="btn-primary disabled:opacity-50">{save.isPending ? t("Saving...") : t("Save product")}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
