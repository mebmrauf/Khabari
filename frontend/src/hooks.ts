"use client";
import { useContext } from "react";
import { toast } from "react-toastify";
import { ShopContext } from "./context/ShopContext";
import axiosInstance from "./utils/axiosInstance";
import { getErrorMessage } from "./utils/errors";
import type { Recipe } from "./types";
import { useT } from "./i18n";
import { returnHref } from "./utils/next";

// Like / save toggles shared by the recipe feed and detail pages
export const useRecipeActions = (onUpdated: (recipe: Recipe) => void) => {
  const { token, navigate } = useContext(ShopContext)!;
  const t = useT();

  const toggle = async (recipe: Recipe, action: "like" | "save") => {
    if (!token) {
      toast.info(t("recipes.loginToLike"));
      return navigate.push(returnHref("/login"));
    }
    try {
      const res = await axiosInstance.post(`/api/recipe/${recipe._id}/${action}`);
      onUpdated({ ...recipe, ...res.data.recipe, author: recipe.author });
      if (action === "save") toast.success(res.data.active ? t("recipes.savedToProfile") : t("recipes.removedSaved"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return {
    toggleLike: (recipe: Recipe) => toggle(recipe, "like"),
    toggleSave: (recipe: Recipe) => toggle(recipe, "save"),
  };
};
