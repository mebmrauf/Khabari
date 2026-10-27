"use client";
import { useCallback } from "react";
import { useLanguage } from "../context/LanguageContext";
import { translateText } from "../../../shared/messages.mjs";
export const useT = () => {
  const {lang} = useLanguage();
  return useCallback((text: string) => translateText(text, lang), [lang]);
};
export const useLocale = () => useLanguage().lang === 'bn' ? 'bn-BD-u-nu-latn' : 'en-GB';
export const useCatalogue = () => {
  const {lang} = useLanguage();
  return (item: {name: string; nameBn?: string}) => lang === 'bn' && item.nameBn ? item.nameBn : item.name;
};
