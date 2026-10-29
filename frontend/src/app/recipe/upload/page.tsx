"use client";
import { useState, useContext, useEffect } from "react";
import { toast } from "react-toastify";
import { useRouter } from "next/navigation";
import { ShopContext, useProducts } from "../../../context/ShopContext";
import axiosInstance from "../../../utils/axiosInstance";
import { getErrorMessage } from "../../../utils/errors";
import PageHeader from "../../../components/ui/PageHeader";
import { Camera, Plus, Trash2, X } from "lucide-react";
import { useCatalogue, useT } from "../../../i18n";
import { returnHref } from "../../../utils/next";
import { shrinkImage } from "../../../utils/shrinkImage";

const MAX_IMAGES = 4;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

type IngredientRow = { name: string; quantity: string; unit: string; product?: string };

export default function RecipeUpload() {
  const router = useRouter();
  const { token, authLoading } = useContext(ShopContext)!;
  const { products } = useProducts();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [prepTime, setPrepTime] = useState("");
  const [servingSize, setServingSize] = useState("");
  const [ingredients, setIngredients] = useState<IngredientRow[]>([{ name: "", quantity: "", unit: "" }]);
  const [steps, setSteps] = useState([""]);
  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const t = useT();
  const catalogue = useCatalogue();

  useEffect(() => {
    if (!authLoading && !token) router.push(returnHref("/login"));
  }, [authLoading, token, router]);

  useEffect(() => {
    const urls = images.map(file => URL.createObjectURL(file));
    queueMicrotask(() => setPreviews(urls));
    return () => urls.forEach(url => URL.revokeObjectURL(url));
  }, [images]);

  const updateIngredient = (idx: number, key: keyof IngredientRow, value: string) => {
    setIngredients(ingredients.map((ing, i) => {
      if (i !== idx) return ing;
      const next = { ...ing, [key]: value };
      // Picking a catalogue product links the ingredient to it and fills in its unit
      if (key === "name") {
        const match = products.find(p => p.name.toLowerCase() === value.trim().toLowerCase() || p.nameBn === value.trim());
        next.product = match?._id;
        if (match && !ing.unit) next.unit = match.unit;
      }
      return next;
    }));
  };

  const addImages = async (files: FileList | null) => {
    if (!files) return;
    // Shrunk first, so a large camera photo isn't rejected as too big
    const picked = await Promise.all(Array.from(files).map(shrinkImage));
    const tooBig = picked.filter(f => f.size > MAX_IMAGE_BYTES);
    if (tooBig.length) toast.error(t("upload.tooBig"));
    setImages(prev => [...prev, ...picked.filter(f => f.size <= MAX_IMAGE_BYTES)].slice(0, MAX_IMAGES));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const form = new FormData();
      form.append("title", title);
      form.append("description", description);
      form.append("prepTime", prepTime);
      if (servingSize) form.append("servingSize", servingSize);
      form.append("ingredients", JSON.stringify(ingredients.map(i => ({ ...i, quantity: Number(i.quantity), product: i.product || null }))));
      form.append("steps", JSON.stringify(steps.map(s => s.trim()).filter(Boolean)));
      images.forEach(image => form.append("images", image));

      const res = await axiosInstance.post("/api/recipe/upload", form, { timeout: 60000 });
      toast.success(res.data.message);
      router.push(`/recipe/${res.data.recipe._id}`);
    } catch (error) {
      toast.error(getErrorMessage(error, t("upload.failed")));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page page-narrow">
      <PageHeader eyebrow={t("upload.eyebrow")} title={t("upload.title")} description={t("upload.intro")} />

      <form onSubmit={handleSubmit} className="space-y-5">
        <section className="panel p-5 sm:p-6 space-y-4">
          <label className="block">
            <span className="field-label">{t("upload.name")}</span>
            <input required maxLength={120} value={title} onChange={e => setTitle(e.target.value)} type="text" className="input-field" placeholder={t("upload.namePlaceholder")} />
          </label>
          <label className="block">
            <span className="field-label">{t("upload.description")}</span>
            <textarea required maxLength={2000} value={description} onChange={e => setDescription(e.target.value)} rows={3} className="input-field resize-none" placeholder={t("upload.descriptionPlaceholder")} />
          </label>
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="field-label">{t("upload.time")}</span>
              <input required min={1} max={1440} value={prepTime} onChange={e => setPrepTime(e.target.value)} type="number" inputMode="numeric" className="input-field" />
            </label>
            <label className="block">
              <span className="field-label">{t("upload.serves")} <span className="font-normal text-gray-500">{t("address.optional")}</span></span>
              <input min={1} max={100} value={servingSize} onChange={e => setServingSize(e.target.value)} type="number" inputMode="numeric" className="input-field" placeholder={t("upload.servesPlaceholder")} />
            </label>
          </div>
        </section>

        <section className="panel p-5 sm:p-6">
          <h2 className="font-bold text-stone-900">{t("upload.photos")} <span className="font-normal text-gray-500">{t("upload.photosMax", { n: MAX_IMAGES })}</span></h2>
          <div className="flex flex-wrap gap-3 mt-3">
            {previews.map((src, i) => (
              <div key={src} className="relative w-24 h-24 rounded-xl overflow-hidden border border-stone-200">
                <img src={src} alt={t("upload.photo", { n: i + 1 })} className="w-full h-full object-cover" />
                <button type="button" onClick={() => setImages(images.filter((_, j) => j !== i))} className="absolute top-1 right-1 w-7 h-7 rounded-full bg-stone-900/70 text-white flex items-center justify-center" aria-label={t("upload.removePhoto", { n: i + 1 })}>
                  <X className="w-4 h-4" aria-hidden />
                </button>
              </div>
            ))}
            {images.length < MAX_IMAGES && (
              <label className="w-24 h-24 rounded-xl border-2 border-dashed border-stone-300 flex flex-col items-center justify-center gap-1 text-gray-500 hover:border-orange-400 hover:text-orange-700 cursor-pointer text-sm font-semibold">
                <Camera className="w-6 h-6" aria-hidden />{t("upload.addPhoto")}
                <input type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif" multiple className="sr-only" onChange={e => { addImages(e.target.files); e.target.value = ""; }} />
              </label>
            )}
          </div>
        </section>

        <section className="panel p-5 sm:p-6">
          <div className="flex justify-between items-center mb-1">
            <h2 className="font-bold text-stone-900">{t("upload.ingredients")}</h2>
            <button type="button" onClick={() => setIngredients([...ingredients, { name: "", quantity: "", unit: "" }])} className="btn-ghost btn-sm text-orange-700"><Plus className="w-4 h-4" aria-hidden />{t("upload.addIngredient")}</button>
          </div>
          <p className="text-sm text-gray-500 mb-4">{t("upload.ingredientsHint")}</p>
          <datalist id="catalogue-products">
            {products.map(p => <option key={p._id} value={catalogue.name(p)}>{catalogue.unit(p.unit)}</option>)}
          </datalist>
          <div className="space-y-3">
            {ingredients.map((ing, idx) => (
              <div key={idx} className="grid grid-cols-[1fr_5rem_5.5rem_auto] gap-2 items-center">
                <input required list="catalogue-products" aria-label={t("upload.ingredientN", { n: idx + 1 })} value={ing.name} onChange={e => updateIngredient(idx, "name", e.target.value)} type="text" placeholder={t("upload.ingredient")} className={`input-field ${ing.product ? "!border-green-500" : ""}`} />
                <input required min="0.001" step="any" aria-label={t("upload.amountN", { n: idx + 1 })} value={ing.quantity} onChange={e => updateIngredient(idx, "quantity", e.target.value)} type="number" inputMode="decimal" placeholder={t("upload.qty")} className="input-field" />
                <input required aria-label={t("upload.unitN", { n: idx + 1 })} value={catalogue.unit(ing.unit)} onChange={e => updateIngredient(idx, "unit", e.target.value)} type="text" placeholder={t("upload.unit")} className="input-field" />
                <button type="button" onClick={() => setIngredients(ingredients.filter((_, i) => i !== idx))} disabled={ingredients.length === 1} className="btn-ghost !p-2 !min-h-0" aria-label={t("upload.removeIngredient", { n: idx + 1 })}>
                  <Trash2 className="w-5 h-5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="panel p-5 sm:p-6">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-bold text-stone-900">{t("upload.method")}</h2>
            <button type="button" onClick={() => setSteps([...steps, ""])} className="btn-ghost btn-sm text-orange-700"><Plus className="w-4 h-4" aria-hidden />{t("upload.addStep")}</button>
          </div>
          <ol className="space-y-3">
            {steps.map((step, idx) => (
              <li key={idx} className="flex gap-3 items-start">
                <span className="w-8 h-8 rounded-full bg-orange-600 text-white flex items-center justify-center font-bold text-sm flex-shrink-0 mt-2">{idx + 1}</span>
                <textarea required aria-label={t("upload.stepN", { n: idx + 1 })} value={step} onChange={e => setSteps(steps.map((s, i) => i === idx ? e.target.value : s))} rows={2} placeholder={t("upload.stepPlaceholder")} className="input-field resize-none flex-1" />
                <button type="button" onClick={() => setSteps(steps.filter((_, i) => i !== idx))} disabled={steps.length === 1} className="btn-ghost !p-2 !min-h-0 mt-1.5" aria-label={t("upload.removeStep", { n: idx + 1 })}>
                  <Trash2 className="w-5 h-5" aria-hidden />
                </button>
              </li>
            ))}
          </ol>
        </section>

        <button disabled={loading} type="submit" className="btn-primary btn-lg btn-block">
          {loading ? t("upload.sending") : t("upload.submit")}
        </button>
      </form>
    </div>
  );
}
