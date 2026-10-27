"use client";
import Link from "next/link";
import { useT } from "../i18n";
export default function NotFound() {
  const t = useT();
  return <div className="p-8 text-center"><h1 className="text-2xl font-bold mb-4">{t("Page not found")}</h1><Link href="/" className="btn-primary">{t("Go to home")}</Link></div>;
}
