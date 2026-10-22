"use client";
import { useContext } from "react";
import { toast } from "react-toastify";
import { ShopContext } from "./context/ShopContext";
import axiosInstance from "./utils/axiosInstance";
import { getErrorMessage } from "./utils/errors";
import type { Recipe } from "./types";

// Like / save toggles shared by the recipe feed and detail pages
export const useRecipeActions = (onUpdated: (recipe: Recipe) => void) => {
  const { token, navigate } = useContext(ShopContext)!;

  const toggle = async (recipe: Recipe, action: "like" | "save") => {
    if (!token) {
      toast.info("Log in to like and save recipes");
      return navigate.push("/login");
    }
    try {
      const res = await axiosInstance.post(`/api/recipe/${recipe._id}/${action}`);
      onUpdated({ ...recipe, ...res.data.recipe, author: recipe.author });
      if (action === "save") toast.success(res.data.active ? "Saved to your profile" : "Removed from saved");
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return {
    toggleLike: (recipe: Recipe) => toggle(recipe, "like"),
    toggleSave: (recipe: Recipe) => toggle(recipe, "save"),
  };
};
