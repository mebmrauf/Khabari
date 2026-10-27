"use client";
import Link from "next/link";
import { useT } from "../i18n";
export default function NotFound() {
  const t = useT();
  return <div className="page page-narrow text-center py-16"><h1 className="section-title">{t("common.notFound")}</h1><p className="text-gray-500 my-4">{t("common.notFoundText")}</p><Link className="btn-primary" href="/">{t("common.goHome")}</Link></div>;
}
