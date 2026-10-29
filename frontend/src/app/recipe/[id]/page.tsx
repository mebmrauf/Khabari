"use client";
import { translateText } from "../../../../../shared/messages.mjs";
import { useCatalogue, useLang } from "../../../i18n";
import { useCallback, useContext, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { toast } from "react-toastify";
import { ShopContext } from "../../../context/ShopContext";
import axiosInstance from "../../../utils/axiosInstance";
import { useRecipeActions } from "../../../hooks";
import PlannerSlotModal from "../../../components/PlannerSlotModal";
import EmptyState from "../../../components/ui/EmptyState";
import SafeImage from "../../../components/ui/SafeImage";
import { Heart, Bookmark, Clock, Users, ChefHat, CalendarPlus, Info } from "lucide-react";
import type { Recipe } from "../../../types";
import { useContent, useT } from "../../../i18n";
import { returnHref } from "../../../utils/next";

export default function RecipeDetail() {
  const { id } = useParams<{ id: string }>();
  const { token, authLoading, navigate } = useContext(ShopContext)!;
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [showPlanner, setShowPlanner] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const t = useT();
  const content = useContent();
  const lang = useLang();
  const catalogue = useCatalogue();

  const { toggleLike, toggleSave } = useRecipeActions(useCallback((r: Recipe) => setRecipe(r), []));

  useEffect(() => {
    if (authLoading) return;
    axiosInstance.get(`/api/recipe/${id}`)
      .then(res => setRecipe(res.data.recipe))
      .catch(() => setNotFound(true));
  }, [id, token, authLoading]);

  if (notFound) {
    return (
      <div className="page page-narrow">
        <EmptyState icon={ChefHat} title={t("recipe.notFound")} description={t("recipe.notFoundText")} />
      </div>
    );
  }
  if (!recipe) return <div className="page page-narrow"><div className="skeleton h-96 rounded-2xl" /></div>;

  const openPlanner = () => {
    if (!token) {
      toast.info(t("recipes.loginToPlan"));
      return navigate.push(returnHref("/login"));
    }
    setShowPlanner(true);
  };

  return (
    <div className="page page-narrow">
      {recipe.status !== "Approved" && (
        <div className="flex items-center gap-2 mb-5 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-amber-900">
          <Info className="w-5 h-5 flex-shrink-0" aria-hidden />
          <span>{t("recipe.statusNote", { status: t(`recipe.status.${recipe.status}`) })}</span>
        </div>
      )}

      {recipe.images.length > 0 ? (
        <div className="mb-6">
          <SafeImage width={1000} src={recipe.images[activeImage]} alt={content.title(recipe)} className="w-full h-64 sm:h-80 object-cover rounded-2xl" fallbackIcon={ChefHat} />
          {recipe.images.length > 1 && (
            <div className="flex gap-2 mt-3">
              {recipe.images.map((img, i) => (
                <button key={img} onClick={() => setActiveImage(i)} aria-label={t("productPage.photo", { n: i + 1 })} className={`w-16 h-16 rounded-xl overflow-hidden border-2 ${i === activeImage ? "border-orange-600" : "border-transparent"}`}>
                  <SafeImage src={img} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <SafeImage className="w-full h-48 rounded-2xl mb-6" fallbackIcon={ChefHat} />
      )}

      <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 mb-2">{content.title(recipe)}</h1>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-gray-500 mb-4">
        <span>{t("recipes.by", { name: typeof recipe.author === "object" ? recipe.author.name : t("recipes.aCook") })}</span>
        {recipe.prepTime ? <span className="inline-flex items-center gap-1.5"><Clock className="w-4 h-4" aria-hidden />{t("slot.minutes", { n: recipe.prepTime })}</span> : null}
        {recipe.servingSize ? <span className="inline-flex items-center gap-1.5"><Users className="w-4 h-4" aria-hidden />{t("recipe.serves", { n: recipe.servingSize })}</span> : null}
      </div>
      <p className="text-stone-700 mb-6">{content.description(recipe)}</p>

      {recipe.status === "Approved" && (
        <div className="flex flex-wrap items-center gap-3 mb-10">
          <button onClick={openPlanner} className="btn-primary"><CalendarPlus className="w-5 h-5" aria-hidden />{t("recipe.addToPlan")}</button>
          <button onClick={() => toggleSave(recipe)} aria-pressed={recipe.savedByMe} className="btn-secondary">
            <Bookmark className={`w-5 h-5 ${recipe.savedByMe ? "fill-orange-600 text-orange-600" : ""}`} aria-hidden />{recipe.savedByMe ? t("recipes.saved") : t("recipes.save")}
          </button>
          <button onClick={() => toggleLike(recipe)} aria-pressed={recipe.likedByMe} aria-label={recipe.likedByMe ? t("recipes.unlike") : t("recipes.like")} className="btn-secondary">
            <Heart className={`w-5 h-5 ${recipe.likedByMe ? "fill-red-500 text-red-500" : ""}`} aria-hidden />{recipe.likesCount}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-5 gap-8">
        <div className="md:col-span-2">
          <h2 className="text-lg font-bold text-stone-900 mb-3">{t("recipe.ingredients")}</h2>
          <ul className="panel divide-y divide-stone-100">
            {recipe.ingredients.map((ing, i) => (
              <li key={i} className="flex justify-between gap-3 px-4 py-3">
                <span className="text-stone-800">{catalogue.name(ing)}{ing.optional ? ` ${t("recipe.optional")}` : ""}</span>
                <span className="text-gray-500 whitespace-nowrap">{ing.quantity} {translateText(ing.unit, lang)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="md:col-span-3">
          <h2 className="text-lg font-bold text-stone-900 mb-3">{t("recipe.method")}</h2>
          <ol className="space-y-4">
            {content.steps(recipe).map((step, i) => (
              <li key={i} className="flex gap-3">
                <span className="w-8 h-8 rounded-full bg-orange-600 text-white flex items-center justify-center font-bold text-sm flex-shrink-0">{i + 1}</span>
                <p className="text-stone-800 pt-1">{step}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {showPlanner && <PlannerSlotModal recipe={recipe} onClose={() => setShowPlanner(false)} />}
    </div>
  );
}
