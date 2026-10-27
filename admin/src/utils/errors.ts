import { translateText } from "../../../shared/messages.mjs";
import { browserLanguage } from "./language";
// Extracts the API's error message from an axios error
export const getErrorMessage = (error: unknown, fallback = "Something went wrong"): string => {
  const err = error as { response?: { data?: { message?: string } }; message?: string };
  const lang = browserLanguage();
  const message = err?.response?.data?.message || err?.message || fallback;
  const translated = translateText(message, lang);
  return lang === "bn" && translated === message && !/[\u0980-\u09ff]/.test(message)
    ? translateText(fallback, lang) : translated;
};

export const shortId = (id: string) => `#${id.slice(-8).toUpperCase()}`;
