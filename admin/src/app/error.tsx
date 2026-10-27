"use client";
import { useT } from "../i18n";
export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useT();
  return <div className="p-8 text-center"><h1 className="text-2xl font-bold mb-4">{t("Something went wrong")}</h1><button className="btn-primary" onClick={reset}>{t("Try again")}</button></div>;
}
