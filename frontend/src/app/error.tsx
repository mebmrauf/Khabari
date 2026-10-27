"use client";
import { useT } from "../i18n";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useT();
  return <div className="page page-narrow text-center py-16"><h1 className="section-title">{t("common.somethingWrong")}</h1><button className="btn-primary mt-4" onClick={reset}>{t("common.retry")}</button></div>;
}
