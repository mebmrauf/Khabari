"use client";
import { useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useRecipeActions } from "../../hooks";
import PlannerSlotModal from "../../components/PlannerSlotModal";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import SafeImage from "../../components/ui/SafeImage";
import { Heart, Bookmark, Clock, ChefHat, CalendarPlus, Search, Plus } from "lucide-react";
import type { Recipe } from "../../types";
import { useContent, useT, useTranslatorRef } from "../../i18n";
import { returnHref } from "../../utils/next";

const PAGE_SIZE = 10;

export default function Recipes() {
  const { token, authLoading, navigate } = useContext(ShopContext)!;
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [query, setQuery] = useState("");
  const [plannerRecipe, setPlannerRecipe] = useState<Recipe | null>(null);
  const t = useT();
  const content = useContent();
  const translateRef = useTranslatorRef();

  const updateRecipe = useCallback((updated: Recipe) => {
    setRecipes(prev => prev.map(r => r._id === updated._id ? updated : r));
  }, []);
  const { toggleLike, toggleSave } = useRecipeActions(updateRecipe);

  const loadPage = useCallback(async (pageToLoad: number, q: string) => {
    try {
      const res = await axiosInstance.get("/api/recipe/feed", { params: { page: pageToLoad, limit: PAGE_SIZE, q: q || undefined } });
      setRecipes(prev => pageToLoad === 1 ? res.data.recipes : [...prev, ...res.data.recipes]);
      setHasMore(pageToLoad < res.data.pagination.pages);
      setPage(pageToLoad);
    } catch (err) {
      toast.error(getErrorMessage(err, translateRef.current("recipes.loadFailed")));
    } finally {
      setLoading(false);
    }
  }, [translateRef]);

  // Reload when the search changes or the login changes (likes/saves are per user)
  useEffect(() => {
    if (authLoading) return;
    const timer = setTimeout(() => loadPage(1, query), 300);
    return () => clearTimeout(timer);
  }, [query, token, authLoading, loadPage]);

  const openPlanner = (recipe: Recipe) => {
    if (!token) {
      toast.info(t("recipes.loginToPlan"));
      return navigate.push(returnHref("/login"));
    }
    setPlannerRecipe(recipe);
  };

  return (
    <div className="page page-medium">
      <PageHeader
        eyebrow={t("recipes.eyebrow")}
        title={t("recipes.title")}
        description={t("recipes.intro")}
        actions={<Link href="/recipe/upload" className="btn-primary"><Plus className="w-5 h-5" aria-hidden />{t("recipes.share")}</Link>}
      />

      <label className="relative block mb-6">
        <span className="sr-only">{t("recipes.search")}</span>
        <Search className="w-5 h-5 text-gray-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
        <input className="input-field !pl-10" placeholder={t("recipes.search")} value={query} onChange={e => setQuery(e.target.value)} type="search" />
      </label>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-80 rounded-2xl" />)}</div>
      ) : recipes.length === 0 ? (
        <EmptyState
          icon={ChefHat}
          title={query ? t("recipes.noMatch") : t("recipes.none")}
          description={query ? t("recipes.noMatchText") : t("recipes.noneText")}
          action={<Link href="/recipe/upload" className="btn-primary">{t("recipes.share")}</Link>}
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {recipes.map((recipe) => (
              <article key={recipe._id} className="card flex flex-col">
                <Link href={`/recipe/${recipe._id}`} tabIndex={-1} aria-hidden className="block">
                  <SafeImage src={recipe.images?.[0]} className="w-full h-52 object-cover" fallbackIcon={ChefHat} />
                </Link>
                <div className="p-4 sm:p-5 flex flex-col flex-1">
                  <div className="flex justify-between items-start gap-3">
                    <Link href={`/recipe/${recipe._id}`} className="text-xl font-bold text-stone-900 leading-snug hover:text-orange-700">{content.title(recipe)}</Link>
                    {recipe.prepTime ? (
                      <span className="badge badge-gray flex-shrink-0"><Clock className="w-3.5 h-3.5" aria-hidden />{t("slot.minutes", { n: recipe.prepTime })}</span>
                    ) : null}
                  </div>
                  <p className="text-sm text-gray-500 mt-1">{t("recipes.by", { name: typeof recipe.author === "object" ? recipe.author.name : t("recipes.aCook") })}</p>
                  <p className="text-stone-700 mt-3 line-clamp-2">{content.description(recipe)}</p>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 mt-auto">
                    <div className="flex items-center gap-1">
                      <button onClick={() => toggleLike(recipe)} aria-pressed={recipe.likedByMe} aria-label={recipe.likedByMe ? t("recipes.unlike") : t("recipes.like")} className="btn-ghost btn-sm !px-2.5">
                        <Heart className={`w-5 h-5 ${recipe.likedByMe ? "fill-red-500 text-red-500" : ""}`} aria-hidden />{recipe.likesCount}
                      </button>
                      <button onClick={() => toggleSave(recipe)} aria-pressed={recipe.savedByMe} className="btn-ghost btn-sm !px-2.5">
                        <Bookmark className={`w-5 h-5 ${recipe.savedByMe ? "fill-orange-600 text-orange-600" : ""}`} aria-hidden />{recipe.savedByMe ? t("recipes.saved") : t("recipes.save")}
                      </button>
                    </div>
                    <button onClick={() => openPlanner(recipe)} className="btn-outline btn-sm">
                      <CalendarPlus className="w-4 h-4" aria-hidden />{t("recipes.addToPlanner")}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
          {hasMore && <button onClick={() => loadPage(page + 1, query)} className="btn-secondary btn-block mt-6">{t("recipes.loadMore")}</button>}
        </>
      )}

      {plannerRecipe && <PlannerSlotModal recipe={plannerRecipe} onClose={() => setPlannerRecipe(null)} />}
    </div>
  );
}
