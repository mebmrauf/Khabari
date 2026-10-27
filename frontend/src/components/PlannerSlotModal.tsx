"use client";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Search, Sparkles, Clock, Check } from "lucide-react";
import axiosInstance from "../utils/axiosInstance";
import { getErrorMessage } from "../utils/errors";
import { nextDays } from "../utils/dates";
import { useContent, useT, useDates } from "../i18n";
import Modal from "./ui/Modal";
import type { MealPlan, MealType } from "../types";

export const MEAL_TYPES: MealType[] = ["Breakfast", "Lunch", "Dinner", "Snack"];

type RecipeOption = { _id: string; title: string; titleBn?: string; prepTime?: number };

type Props = {
  // Pass a recipe to choose the day/meal, or a day/meal to choose the recipe
  recipe?: RecipeOption;
  date?: string;
  mealType?: MealType;
  onClose: () => void;
  onSaved?: (plan: MealPlan) => void;
};

export default function PlannerSlotModal({ recipe, date, mealType, onClose, onSaved }: Props) {
  const [day, setDay] = useState(date || nextDays(1)[0]);
  const [meal, setMeal] = useState<MealType>(mealType || "Dinner");
  const [recipeId, setRecipeId] = useState(recipe?._id || "");
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<RecipeOption[]>([]);
  const [ideas, setIdeas] = useState<RecipeOption[]>([]);
  const [saving, setSaving] = useState(false);
  const t = useT();
  const content = useContent();
  const formatDay = useDates().day;
  const mealName = (m: MealType) => t(`meal.${m}`);

  const choosingRecipe = !recipe;

  useEffect(() => {
    if (!choosingRecipe) return;
    const timer = setTimeout(() => {
      axiosInstance.get("/api/recipe/feed", { params: { limit: 50, q: query || undefined } })
        .then(res => setOptions(res.data.recipes))
        .catch(() => setOptions([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query, choosingRecipe]);

  const loadIdeas = async () => {
    try {
      const res = await axiosInstance.post("/api/ai/suggest-variety", { mealType: meal, limit: 5 });
      setIdeas(res.data.recipes);
      if (res.data.recipes.length === 0) toast.info(t("slot.allUsed"));
    } catch (err) {
      toast.error(getErrorMessage(err, t("slot.suggestFailed")));
    }
  };

  const save = async () => {
    if (!recipeId) return toast.error(t("slot.chooseRecipe"));
    setSaving(true);
    try {
      const res = await axiosInstance.put("/api/planner/slot", { date: day, mealType: meal, recipeId });
      toast.success(t("slot.added", { meal: mealName(meal), day: formatDay(day) }));
      onSaved?.(res.data.plan);
      onClose();
    } catch (err) {
      toast.error(getErrorMessage(err, t("slot.addFailed")));
    } finally {
      setSaving(false);
    }
  };

  const recipeButton = (r: RecipeOption) => {
    const selected = recipeId === r._id;
    return (
      <button
        key={r._id}
        type="button"
        onClick={() => setRecipeId(r._id)}
        aria-pressed={selected}
        className={`w-full flex items-center justify-between gap-3 text-left px-4 py-3 rounded-xl border-2 transition-colors ${selected ? "border-orange-600 bg-orange-50" : "border-stone-200 hover:border-stone-300"}`}
      >
        <span className="font-medium text-stone-900">{content.title(r)}</span>
        <span className="flex items-center gap-2 text-sm text-gray-500 flex-shrink-0">
          {r.prepTime ? <><Clock className="w-4 h-4" aria-hidden />{t("slot.minutes", { n: r.prepTime })}</> : null}
          {selected && <Check className="w-5 h-5 text-orange-600" aria-hidden />}
        </span>
      </button>
    );
  };

  return (
    <Modal
      title={recipe ? t("slot.addTitle") : t("slot.chooseTitle", { meal: mealName(meal) })}
      description={recipe ? content.title(recipe) : formatDay(day, { weekday: "long", day: "numeric", month: "long" })}
      onClose={onClose}
      footer={<>
        <button onClick={onClose} className="btn-secondary">{t("common.cancel")}</button>
        <button onClick={save} disabled={saving || !recipeId} className="btn-primary">{saving ? t("common.saving") : t("slot.save")}</button>
      </>}
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="field-label">{t("slot.day")}</span>
            <select className="input-field" value={day} onChange={e => setDay(e.target.value)} disabled={Boolean(date)}>
              {[...new Set([day, ...nextDays(14)])].map(d => <option key={d} value={d}>{formatDay(d)}</option>)}
            </select>
          </label>
          <label>
            <span className="field-label">{t("slot.meal")}</span>
            <select className="input-field" value={meal} onChange={e => setMeal(e.target.value as MealType)} disabled={Boolean(mealType)}>
              {MEAL_TYPES.map(m => <option key={m} value={m}>{mealName(m)}</option>)}
            </select>
          </label>
        </div>

        {choosingRecipe && (
          <>
            <label className="relative block">
              <span className="sr-only">{t("slot.search")}</span>
              <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
              <input className="input-field !pl-10" placeholder={t("slot.search")} value={query} onChange={e => setQuery(e.target.value)} />
            </label>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {options.length === 0 ? <p className="text-gray-500 text-center py-4">{t("slot.none")}</p> : options.map(recipeButton)}
            </div>
            <button type="button" onClick={loadIdeas} className="btn-ghost btn-sm !px-2 text-orange-700">
              <Sparkles className="w-4 h-4" aria-hidden />{t("slot.suggest")}
            </button>
            {ideas.length > 0 && <div className="space-y-2">{ideas.map(recipeButton)}</div>}
          </>
        )}
      </div>
    </Modal>
  );
}
