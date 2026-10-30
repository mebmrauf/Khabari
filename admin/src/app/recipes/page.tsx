"use client";
import { useT, useLocale } from "../../i18n";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";

type Recipe = {
  _id: string;
  title: string;
  titleBn?: string;
  description: string;
  descriptionBn?: string;
  status: "Pending" | "Approved" | "Rejected";
  author?: { name: string; email: string } | null;
  ingredients: { name: string; nameBn?: string; quantity: number; unit: string }[];
  steps: string[];
  stepsBn?: string[];
  images: string[];
  prepTime?: number;
  createdAt: string;
};

const STATUS_STYLE = {
  Approved: "bg-green-100 text-green-700",
  Pending: "bg-yellow-100 text-yellow-700",
  Rejected: "bg-red-100 text-red-700",
};

export default function Recipes() {
  const t = useT();
  const locale = useLocale();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<"" | Recipe["status"]>("Pending");

  const { data: recipes = [], isLoading, isError, error } = useQuery({
    queryKey: ["adminRecipes", filter],
    queryFn: async () => (await axiosInstance.get("/api/admin/recipes", { params: { status: filter || undefined, limit: 200 } })).data.recipes as Recipe[],
  });

  const updateStatus = useMutation({
    mutationFn: async ({ recipeId, status }: { recipeId: string; status: string }) =>
      (await axiosInstance.put("/api/admin/recipe/status", { recipeId, status })).data,
    onSuccess: (data) => {
      toast.success(data.message);
      queryClient.invalidateQueries({ queryKey: ["adminRecipes"] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div>
      <div className="space-y-3 mb-6">
        <h1 className="text-2xl font-bold text-gray-900"> {t("Recipe Moderation")} </h1>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {(["Pending", "Approved", "Rejected", ""] as const).map(s => (
            <button key={s || "all"} onClick={() => setFilter(s)} className={`px-3 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap ${filter === s ? "bg-orange-600 text-white" : "bg-white border border-gray-200 text-gray-600"}`}>
              {t(s || "All")}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? <p className="text-gray-500"> {t("Loading recipes...")} </p> : isError ? <p className="text-red-500"> {t("Error:")} {getErrorMessage(error)}</p> : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {recipes.map((recipe) => (
            <div key={recipe._id} className="bg-white p-4 sm:p-6 rounded-2xl border border-gray-200 shadow-sm">
              <div className="flex justify-between items-start gap-4 mb-3">
                <div className="flex gap-3 min-w-0">
                  {recipe.images[0] && <img src={recipe.images[0]} alt="" className="w-16 h-16 rounded-xl object-cover flex-shrink-0" />}
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-bold text-gray-900 break-words">{locale.startsWith("bn") && recipe.titleBn ? recipe.titleBn : recipe.title}</h2>
                    <p className="text-sm text-gray-500"> {t("By")} {recipe.author?.name || t("Unknown")} · {new Date(recipe.createdAt).toLocaleDateString(locale)}{recipe.prepTime ? t(` · ${recipe.prepTime} min`) : ""}</p>
                  </div>
                </div>
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${STATUS_STYLE[recipe.status]}`}>{t(recipe.status)}</span>
              </div>
              <p className="text-sm text-gray-700 mb-3">{locale.startsWith("bn") && recipe.descriptionBn ? recipe.descriptionBn : recipe.description}</p>
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold text-orange-600"> {t("Ingredients & steps")} </summary>
                <ul className="mt-2 list-disc pl-5 text-gray-600">
                  {recipe.ingredients.map((ing, i) => <li key={i}>{locale.startsWith("bn") && ing.nameBn ? ing.nameBn : ing.name} — {ing.quantity} {t(ing.unit)}</li>)}
                </ul>
                <ol className="mt-2 list-decimal pl-5 text-gray-600 space-y-1">
                  {recipe.steps.map((step, i) => <li key={i}>{locale.startsWith("bn") && recipe.stepsBn?.[i] ? recipe.stepsBn[i] : step}</li>)}
                </ol>
              </details>

              <div className="flex gap-3 mt-5">
                {recipe.status !== 'Approved' && (
                  <button
                    onClick={() => updateStatus.mutate({ recipeId: recipe._id, status: 'Approved' })}
                    disabled={updateStatus.isPending}
                    className="flex-1 bg-orange-600 text-white py-2 rounded-xl font-bold hover:bg-orange-700 transition disabled:opacity-50"
                  >
                     {t("Approve")} </button>
                )}
                {recipe.status !== 'Rejected' && (
                  <button
                    onClick={() => updateStatus.mutate({ recipeId: recipe._id, status: 'Rejected' })}
                    disabled={updateStatus.isPending}
                    className="flex-1 bg-red-100 text-red-700 py-2 rounded-xl font-bold hover:bg-red-200 transition disabled:opacity-50"
                  >
                     {t("Reject")} </button>
                )}
              </div>
            </div>
          ))}
          {recipes.length === 0 && <p className="text-gray-500"> {filter ? t(`No ${filter.toLowerCase()} recipes.`) : t("No recipes yet.")} </p>}
        </div>
      )}
    </div>
  );
}
