"use client";
import { useCallback, useEffect, useMemo, useRef } from "react";
import { useLanguage, type Lang } from "../context/LanguageContext";
import { formatNumber, money, banglaDigits } from "../utils/format";
import * as nav from "./nav";
import * as shopkeeper from "./shopkeeper";
import * as mess from "./mess";
import * as common from "./common";
import * as places from "./places";
import * as shopping from "./shopping";
import * as orders from "./orders";
import * as planning from "./planning";
import * as auth from "./auth";
import * as profile from "./profile";
import * as info from "./info";

// English / Bangla strings, one file per area. Each file lists English and Bangla side by side,
// and the Bangla object must have every English key, so nothing is left untranslated.
// Use {name} placeholders for values: t("cart.minOrder", { amount: "৳200" }).
const areas = [common, places, shopping, orders, planning, auth, profile, info, nav, shopkeeper, mess];

const en = Object.assign({}, ...areas.map(a => a.en)) as UnionToIntersection<(typeof areas)[number]["en"]>;
const bn = Object.assign({}, ...areas.map(a => a.bn)) as Record<TranslationKey, string>;

type UnionToIntersection<U> = (U extends unknown ? (k: U) => void : never) extends (k: infer I) => void ? I : never;

export type TranslationKey = keyof typeof en;
export type { Lang };
type Params = Record<string, string | number>;

export const translate = (lang: Lang, key: TranslationKey, params?: Params) => {
  const text: string = (lang === "bn" ? bn[key] : en[key]) ?? en[key] ?? key;
  // Numbers inside Bangla text use Bangla digits; values that are already text (an order number) are left alone
  return params ? text.replace(/\{(\w+)\}/g, (_, name) => {
    const value = params[name];
    return typeof value === "number" && lang === "bn" ? banglaDigits(formatNumber(value)) : String(value ?? "");
  }) : text;
};

export const useT = () => {
  const { lang } = useLanguage();
  return useCallback((key: TranslationKey, params?: Params) => translate(lang, key, params), [lang]);
};

export const useLang = () => useLanguage().lang;

// ৳1,25,000 in English, ৳১,২৫,০০০ in Bangla
export const useMoney = () => {
  const lang = useLang();
  return useCallback((amount: number) => (lang === "bn" ? banglaDigits(money(amount)) : money(amount)), [lang]);
};

// The current translator for callbacks and effects that shouldn't re-run when the language changes
export const useTranslatorRef = () => {
  const t = useT();
  const ref = useRef(t);
  useEffect(() => { ref.current = t; }, [t]);
  return ref;
};

// Bangla month and day names with the same 0-9 digits used for prices, phone numbers and codes
const locale = (lang: Lang) => (lang === "bn" ? "bn-BD" : "en-GB");

// Dates in the reader's language: "22 Oct 2026" or "২২ অক্টো, ২০২৬"
export const formatDate = (lang: Lang, date: string | number | Date, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(date).toLocaleDateString(locale(lang), options);

const UNITS = ["kg", "g", "l", "ml", "pcs", "dozen", "pack", "bundle"] as const;

// Language-aware helpers for catalogue data:
// unit("kg") -> "kg" / "কেজি"; num(1.5) -> "1.5" / "১.৫"; qty(1.5, "kg") -> "1.5 kg" / "১.৫ কেজি";
// name(product) -> its Bangla name in Bangla when the catalogue has one
export const useCatalogue = () => {
  const lang = useLang();
  const t = useT();
  return useMemo(() => {
    const unit = (value: string) => (UNITS as readonly string[]).includes(value) ? t(`unit.${value}` as TranslationKey) : value;
    const num = (value: number) => (lang === "bn" ? banglaDigits(formatNumber(value)) : formatNumber(value));
    return {
      unit,
      num,
      qty: (quantity: number, value: string) => `${num(quantity)} ${unit(value)}`,
      name: (item: { name: string; nameBn?: string }) => (lang === "bn" && item.nameBn) || item.name,
    };
  }, [lang, t]);
};

// "রাত ৯:২৬", the way time is said in Bangla, instead of the browser's "৯:২৬ PM"
const BANGLA_PERIODS: [number, string][] = [[5, "রাত"], [12, "সকাল"], [16, "দুপুর"], [18, "বিকেল"], [20, "সন্ধ্যা"], [24, "রাত"]];
export const banglaTime = (value: string | number | Date) => {
  const d = new Date(value);
  const hour = d.getHours();
  const period = BANGLA_PERIODS.find(([until]) => hour < until)![1];
  return banglaDigits(`${period} ${hour % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")}`);
};

// Dates for the reader's language. day() takes a "YYYY-MM-DD" calendar day.
export const useDates = () => {
  const lang = useLang();
  return useMemo(() => ({
    day: (day: string, options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
      new Date(`${day}T00:00:00`).toLocaleDateString(locale(lang), options),
    date: (value: string | number | Date, options?: Intl.DateTimeFormatOptions) => formatDate(lang, value, options),
    dateTime: (value: string | number | Date) => lang === "bn"
      ? `${new Date(value).toLocaleDateString(locale(lang), { day: "numeric", month: "short" })}, ${banglaTime(value)}`
      : new Date(value).toLocaleString(locale(lang), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }),
    time: (value: string | number | Date) => lang === "bn"
      ? banglaTime(value)
      : new Date(value).toLocaleTimeString(locale(lang), { hour: "numeric", minute: "2-digit" }),
  }), [lang]);
};

// Content stays in its author's language unless a translation has been supplied.
export const useContent = () => {
  const lang = useLang();
  return {
    title: (item: {title: string; titleBn?: string}) => lang === 'bn' && item.titleBn ? item.titleBn : item.title,
    description: (item: {description: string; descriptionBn?: string}) => lang === 'bn' && item.descriptionBn ? item.descriptionBn : item.description,
    steps: (item: {steps: string[]; stepsBn?: string[]}) => item.steps.map((step, i) => lang === 'bn' && item.stepsBn?.[i] ? item.stepsBn[i] : step),
  };
};
