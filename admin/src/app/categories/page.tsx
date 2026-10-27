"use client";
import { useT, useCatalogue } from "../../i18n";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import type { Category } from "../../types";
import { useDialog } from "../../components/ui/DialogProvider";

type SubCategory = { name: string; nameBn?: string; value: string };
type FormState = { id?: string; name: string; nameBn: string; value: string; subCategories: SubCategory[] };

// "Tea & Coffee" -> "tea_coffee"
const toValue = (name: string) => name.toLowerCase().replace(/&/g, " ").replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

export default function Categories() {
  const t = useT();
  const name = useCatalogue();
  const queryClient = useQueryClient();
  const dialog = useDialog();
  const [form, setForm] = useState<FormState | null>(null);

  const { data: categories = [], isLoading } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await axiosInstance.get("/api/category/list")).data.categories as Category[],
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["categories"] });

  const save = useMutation({
    mutationFn: async (state: FormState) => (await axiosInstance.post(state.id ? "/api/category/update" : "/api/category/add", state)).data,
    onSuccess: (data) => { toast.success(data.message); setForm(null); invalidate(); },
    onError: (err) => toast.error(getErrorMessage(err, "Failed to save category")),
  });

  const remove = useMutation({
    mutationFn: async (id: string) => (await axiosInstance.post("/api/category/remove", { id })).data,
    onSuccess: (data) => { toast.success(data.message); invalidate(); },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const updateSub = (index: number, name: string) => {
    if (!form) return;
    setForm({ ...form, subCategories: form.subCategories.map((s, i) => i === index ? { ...s, name, value: toValue(name) } : s) });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <h1 className="text-2xl font-bold text-gray-900"> {t("Categories")} </h1>
        <button onClick={() => setForm({ name: "", nameBn: "", value: "", subCategories: [] })} className="btn-primary"> {t("+ Add Category")} </button>
      </div>

      {isLoading ? <p className="text-gray-500"> {t("Loading...")} </p> : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {categories.map(cat => (
            <div key={cat._id} className="bg-white rounded-2xl border border-gray-200 p-5">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="font-bold text-gray-900">{name(cat)}</p>
                  <p className="text-xs text-gray-400 font-mono">{cat.value}</p>
                </div>
                <div className="space-x-3 text-sm">
                  <button onClick={() => setForm({ id: cat._id, name: cat.name, nameBn: cat.nameBn || "", value: cat.value, subCategories: cat.subCategories.map(({ name, nameBn, value }) => ({ name, nameBn: nameBn || "", value })) })} className="text-blue-600 font-bold hover:underline"> {t("Edit")} </button>
                  <button onClick={async () => { if (await dialog.confirm({ title: t(`Delete ${name(cat)}?`), confirmLabel: t("Delete"), danger: true })) remove.mutate(cat._id); }} className="btn-ghost btn-sm text-red-700"> {t("Delete")} </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {cat.subCategories.map(sub => <span key={sub.value} className="px-2 py-1 bg-gray-100 rounded-lg text-xs text-gray-600">{name(sub)}</span>)}
                {cat.subCategories.length === 0 && <span className="text-xs text-gray-400"> {t("No sub-categories")} </span>}
              </div>
            </div>
          ))}
          {categories.length === 0 && (
            <p className="text-gray-500"> {t("No categories yet. Add one, or run")} <code className="bg-gray-100 px-1 rounded">npm run seed:categories</code>  {t("in the backend.")} </p>
          )}
        </div>
      )}

      {form && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" onClick={() => setForm(null)}>
          <form
            onClick={e => e.stopPropagation()}
            onSubmit={e => { e.preventDefault(); save.mutate({ ...form, subCategories: form.subCategories.filter(s => s.name.trim()) }); }}
            className="bg-white rounded-3xl w-full max-w-lg p-6 max-h-[90vh] overflow-y-auto space-y-4"
          >
            <h2 className="text-xl font-bold text-gray-900">{form.id ? t("Edit category") : t("Add category")}</h2>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5"> {t("Name")} </label>
              <input required maxLength={60} className="input-field" value={form.name} onChange={e => setForm({ ...form, name: e.target.value, value: form.id ? form.value : toValue(e.target.value) })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5"> {t("Bangla name (optional)")} </label>
              <input maxLength={60} lang="bn" className="input-field" value={form.nameBn} onChange={e => setForm({ ...form, nameBn: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1.5"> {t("Value (used in URLs and products)")} </label>
              <input required pattern="[a-z0-9_]+" maxLength={60} className="input-field font-mono" value={form.value} onChange={e => setForm({ ...form, value: e.target.value })} />
            </div>
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="text-xs font-semibold text-gray-600"> {t("Sub-categories")} </label>
                <button type="button" onClick={() => setForm({ ...form, subCategories: [...form.subCategories, { name: "", nameBn: "", value: "" }] })} className="text-sm font-bold text-orange-600 hover:underline"> {t("+ Add")} </button>
              </div>
              <div className="space-y-2">
                {form.subCategories.map((sub, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <input className="input-field" placeholder={t("Name")} value={sub.name} onChange={e => updateSub(i, e.target.value)} />
                    <input className="input-field" lang="bn" placeholder="বাংলা নাম" aria-label={t("Bangla name")} value={sub.nameBn || ""} onChange={e => setForm({ ...form, subCategories: form.subCategories.map((s, j) => j === i ? { ...s, nameBn: e.target.value } : s) })} />
                    <span className="text-xs text-gray-400 font-mono w-32 truncate">{sub.value}</span>
                    <button type="button" onClick={() => setForm({ ...form, subCategories: form.subCategories.filter((_, j) => j !== i) })} className="text-gray-400 hover:text-red-500 px-2">×</button>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setForm(null)} className="px-4 py-2 text-gray-500 font-bold"> {t("Cancel")} </button>
              <button type="submit" disabled={save.isPending} className="btn-primary disabled:opacity-50">{save.isPending ? t("Saving...") : t("Save")}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
