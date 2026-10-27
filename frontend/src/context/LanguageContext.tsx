"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { siteCopy } from "../../../shared/site.mjs";

export type Lang = "en" | "bn";
const LanguageContext = createContext<{lang: Lang; setLang: (lang: Lang) => void}>({lang: "en", setLang: () => {}});
export function LanguageProvider({ children, initialLang = "en" }: { children: ReactNode; initialLang?: Lang }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const pathname = usePathname();
  useEffect(() => {
    // Restore older browser preferences once; subsequent page loads use the cookie.
    if (document.cookie.split('; ').some(part => part.startsWith('khabari_lang='))) return;
    try {
      const saved = JSON.parse(localStorage.getItem('lang') || 'null');
      if (saved === 'bn' || saved === 'en') queueMicrotask(() => setLangState(saved));
    } catch { /* retain the server language */ }
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.cookie = `khabari_lang=${lang}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    const copy = siteCopy[lang];
    document.title = false ? copy.adminTitle : pathname === '/terms' ? copy.terms : pathname === '/privacy' ? copy.privacy : copy.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', false ? copy.adminDescription : copy.description);
  }, [lang, pathname]);
  const setLang = useCallback((value: Lang) => {
    document.documentElement.lang = value;
    localStorage.setItem('lang', JSON.stringify(value));
    setLangState(value);
  }, []);
  return <LanguageContext.Provider value={{lang, setLang}}>{children}</LanguageContext.Provider>;
}
export const useLanguage = () => useContext(LanguageContext);
