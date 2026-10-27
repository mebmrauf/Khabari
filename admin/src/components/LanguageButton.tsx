"use client";
import { useLanguage } from "../context/LanguageContext";
export default function LanguageButton() {
  const {lang, setLang} = useLanguage();
  return <button type="button" onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')} className="btn-secondary btn-sm" aria-label={lang === 'bn' ? 'ইংরেজিতে দেখুন' : 'Switch to Bangla'}>{lang === 'bn' ? 'EN' : 'বাংলা'}</button>;
}
