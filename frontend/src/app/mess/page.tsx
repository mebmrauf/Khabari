"use client";
import { useContext, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, UsersRound } from "lucide-react";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useT, useLang, formatDate, type TranslationKey } from "../../i18n";
import PageHeader from "../../components/ui/PageHeader";
import EmptyState from "../../components/ui/EmptyState";
import MessSetup from "../../components/mess/MessSetup";
import SummaryTab from "../../components/mess/SummaryTab";
import MealsTab from "../../components/mess/MealsTab";
import MoneyTab from "../../components/mess/MoneyTab";
import MembersTab from "../../components/mess/MembersTab";
import { dayKey, shiftMonth, type Mess, type MonthData } from "../../components/mess/types";

const TABS: { id: string; key: TranslationKey }[] = [
  { id: "summary", key: "mess.tab.summary" },
  { id: "meals", key: "mess.tab.meals" },
  { id: "money", key: "mess.tab.money" },
  { id: "members", key: "mess.tab.members" },
];

export default function MessPage() {
  const { token, authLoading } = useContext(ShopContext)!;
  const t = useT();
  const lang = useLang();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("summary");
  const [month, setMonth] = useState(() => dayKey(new Date()).slice(0, 7));

  const messQuery = useQuery({
    queryKey: ["mess"],
    queryFn: async () => (await axiosInstance.get("/api/mess")).data.mess as Mess | null,
    enabled: Boolean(token),
  });
  const mess = messQuery.data;

  const monthQuery = useQuery({
    queryKey: ["messMonth", month],
    queryFn: async () => (await axiosInstance.get(`/api/mess/month/${month}`)).data as MonthData,
    enabled: Boolean(mess),
  });

  // After any change: reload the mess and the month being viewed
  const refresh = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ["mess"] }),
    queryClient.invalidateQueries({ queryKey: ["messMonth"] }),
  ]);

  if (authLoading || (token && messQuery.isLoading)) {
    return <div className="page page-narrow space-y-4"><div className="skeleton h-24 rounded-2xl" /><div className="skeleton h-64 rounded-2xl" /></div>;
  }

  if (!token) {
    return (
      <div className="page page-narrow">
        <EmptyState icon={UsersRound} title={t("mess.loginTitle")} description={t("mess.loginText")}
          action={<Link href="/login?next=/mess" className="btn-primary btn-lg">{t("mess.login")}</Link>} />
      </div>
    );
  }

  if (messQuery.isError) {
    return <div className="page page-narrow"><p className="panel p-6 text-red-700">{getErrorMessage(messQuery.error)}</p></div>;
  }

  if (!mess) return <MessSetup onDone={refresh} />;

  const monthLabel = formatDate(lang, `${month}-01T00:00:00`, { month: "long", year: "numeric" });
  const data = monthQuery.data;
  const thisMonth = dayKey(new Date()).slice(0, 7);

  return (
    <div className="page">
      <PageHeader eyebrow={t("mess.eyebrow")} title={mess.name} />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div className="flex gap-2 overflow-x-auto scroll-chips pb-1 -mx-4 px-4 sm:mx-0 sm:px-0" role="tablist">
          {TABS.map(({ id, key }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              role="tab"
              aria-selected={tab === id}
              className={`btn-sm whitespace-nowrap rounded-full border px-4 font-semibold ${tab === id ? "bg-orange-600 border-orange-600 text-white" : "bg-white border-stone-300 text-stone-700 hover:border-orange-300"}`}
            >
              {t(key)}
            </button>
          ))}
        </div>

        {/* The meals tab has its own day switcher */}
        {(tab === "summary" || tab === "money") && (
          <div className="flex items-center justify-between sm:justify-end gap-1 panel px-1 py-1">
            <button className="btn-ghost btn-sm !px-2" onClick={() => setMonth(shiftMonth(month, -1))} aria-label={t("mess.prevMonth")}>
              <ChevronLeft className="w-5 h-5" aria-hidden />
            </button>
            <span className="min-w-36 text-center font-semibold text-stone-900">{monthLabel}</span>
            <button className="btn-ghost btn-sm !px-2" onClick={() => setMonth(shiftMonth(month, 1))} disabled={month >= thisMonth} aria-label={t("mess.nextMonth")}>
              <ChevronRight className="w-5 h-5" aria-hidden />
            </button>
          </div>
        )}
      </div>

      {tab === "members" ? (
        <MembersTab mess={mess} onChange={refresh} />
      ) : !data ? (
        monthQuery.isError
          ? <p className="panel p-6 text-red-700">{getErrorMessage(monthQuery.error)}</p>
          : <div className="skeleton h-72 rounded-2xl" />
      ) : (
        <>
          {tab === "summary" && <SummaryTab data={data} onOpenMeals={() => setTab("meals")} />}
          {tab === "meals" && <MealsTab data={data} month={month} onMonthChange={setMonth} onSaved={refresh} />}
          {tab === "money" && <MoneyTab data={data} month={month} onChange={refresh} />}
        </>
      )}
    </div>
  );
}
