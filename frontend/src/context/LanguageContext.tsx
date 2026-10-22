"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

export type Lang = "en" | "bn";

type LanguageContextType = { lang: Lang; setLang: (lang: Lang) => void };

// Kept apart from the shop context so every provider, including dialogs, can follow the chosen language
const LanguageContext = createContext<LanguageContextType>({ lang: "en", setLang: () => {} });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("en");

  // The choice saved in this browser
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("lang") || "null");
      if (saved === "bn" || saved === "en") setLangState(saved);
    } catch { /* keep English */ }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((value: Lang) => {
    setLangState(value);
    localStorage.setItem("lang", JSON.stringify(value));
  }, []);

  return <LanguageContext.Provider value={{ lang, setLang }}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);
