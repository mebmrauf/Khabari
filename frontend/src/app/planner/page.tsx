"use client";
import { useState, useEffect, useContext, useMemo } from "react";
import Link from "next/link";
import { toast } from "react-toastify";
import { ShopContext } from "../../context/ShopContext";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { apiDayKey, nextDays, toDayKey } from "../../utils/dates";
import { useContent, useT, useDates, useTranslatorRef } from "../../i18n";
import PlannerSlotModal from "../../components/PlannerSlotModal";
import { useDialog } from "../../components/ui/DialogProvider";
import { Sparkles, ClipboardList, Plus, X } from "lucide-react";
import PageHeader from "../../components/ui/PageHeader";
import type { MealPlan, MealType } from "../../types";
import { returnHref } from "../../utils/next";

const MEAL_TYPES: MealType[] = ["Breakfast", "Lunch", "Dinner"];

type AiPlan = { startDate: string; endDate: string; plan: { date: string; mealType: MealType; recipe: string }[] };

export default function Planner() {
  const { token, authLoading, navigate } = useContext(ShopContext)!;
  const dialog = useDialog();

  const [plan, setPlan] = useState<MealPlan | null>(null);
  const [fetching, setFetching] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [chatInput, setChatInput] = useState("");
  const [refining, setRefining] = useState(false);
  const [buildingList, setBuildingList] = useState(false);
  const [picker, setPicker] = useState<{ date: string; mealType: MealType } | null>(null);
  const t = useT();
  const content = useContent();
  const translateRef = useTranslatorRef();
  const dates = useDates();
  const formatDay = dates.day;

  useEffect(() => {
    if (authLoading) return;
    if (!token) {
      queueMicrotask(() => setFetching(false));
      return;
    }
    axiosInstance.get("/api/planner/my-plan")
      .then(res => setPlan(res.data.plan))
      .catch(err => toast.error(getErrorMessage(err, translateRef.current("planner.loadFailed"))))
      .finally(() => setFetching(false));
  }, [token, authLoading, translateRef]);

  // Show the saved plan's days if it covers today or later, otherwise the next 7 days
  const days = useMemo(() => {
    const today = toDayKey(new Date());
    if (plan && apiDayKey(plan.endDate) >= today) {
      const start = apiDayKey(plan.startDate) > today ? apiDayKey(plan.startDate) : today;
      const end = apiDayKey(plan.endDate);
      const range = nextDays(14, new Date(`${start}T00:00:00`)).filter(d => d <= end);
      return range.length >= 7 ? range : nextDays(7, new Date(`${start}T00:00:00`));
    }
    return nextDays(7);
  }, [plan]);

  const slots = useMemo(() => {
    const map = new Map<string, MealPlan["schedule"][number]>();
    plan?.schedule.forEach(slot => map.set(`${apiDayKey(slot.date)}_${slot.mealType}`, slot));
    return map;
  }, [plan]);

  const requireLogin = () => {
    if (token) return true;
    toast.info(t("planner.loginFirst"));
    navigate.push(returnHref("/login"));
    return false;
  };

  const saveAiPlan = async (aiPlan: AiPlan) => {
    const res = await axiosInstance.post("/api/planner/create", {
      startDate: aiPlan.startDate,
      endDate: aiPlan.endDate,
      schedule: aiPlan.plan.map(({ date, mealType, recipe }) => ({ date, mealType, recipe })),
    });
    setPlan(res.data.plan);
  };

  const handleGenerateAI = async () => {
    if (!requireLogin()) return;
    if (plan?.schedule.length && !await dialog.confirm({ title: t("planner.replaceTitle"), message: t("planner.replaceText"), confirmLabel: t("planner.replaceConfirm") })) return;
    setGenerating(true);
    try {
      const response = await axiosInstance.post("/api/ai/suggest-plan", { days: 7, mealsPerDay: 3, startDate: toDayKey(new Date()) });
      await saveAiPlan(response.data);
      toast.success(t("planner.generated"));
    } catch (err) {
      toast.error(getErrorMessage(err, t("planner.generateFailed")));
    } finally {
      setGenerating(false);
    }
  };

  const handleRefinePlan = async () => {
    if (!chatInput.trim() || !requireLogin()) return;
    setRefining(true);
    try {
      const response = await axiosInstance.post("/api/ai/refine-plan", { prompt: chatInput.trim() });
      await saveAiPlan(response.data);
      setChatInput("");
      toast.success(t("planner.refined"));
    } catch (err) {
      toast.error(getErrorMessage(err, t("planner.refineFailed")));
    } finally {
      setRefining(false);
    }
  };

  const removeSlot = async (date: string, mealType: MealType) => {
    try {
      const res = await axiosInstance.delete("/api/planner/slot", { data: { date, mealType } });
      setPlan(res.data.plan);
    } catch (err) {
      toast.error(getErrorMessage(err, t("planner.removeFailed")));
    }
  };

  const generateGroceryList = async () => {
    if (!requireLogin()) return;
    if (!plan || plan.schedule.length === 0) return toast.error(t("planner.addMealsFirst"));

    setBuildingList(true);
    try {
      await axiosInstance.post("/api/cart/generate", { mealPlanId: plan._id });
      toast.success(t("planner.listReady"));
      navigate.push("/grocery-list");
    } catch (err) {
      toast.error(getErrorMessage(err, t("planner.listFailed")));
    } finally {
      setBuildingList(false);
    }
  };

  if (fetching || authLoading) return <div className="page"><div className="skeleton h-72 rounded-2xl" /></div>;

  const today = toDayKey(new Date());

  return (
    <div className="page">
      <PageHeader
        eyebrow={t("planner.eyebrow")}
        title={t("planner.title")}
        description={t("planner.intro")}
        actions={<>
          <button onClick={handleGenerateAI} disabled={generating} className="btn-secondary">
            <Sparkles className="w-5 h-5 text-orange-600" aria-hidden />{generating ? t("planner.planning") : t("planner.ai")}
          </button>
          <button onClick={generateGroceryList} disabled={buildingList} className="btn-primary">
            <ClipboardList className="w-5 h-5" aria-hidden />{buildingList ? t("planner.building") : t("planner.makeList")}
          </button>
        </>}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-3 sm:gap-4">
        {days.map((day) => (
          <section key={day} className={`panel overflow-hidden ${day === today ? "ring-2 ring-orange-600/40" : ""}`} aria-label={formatDay(day, { weekday: "long", day: "numeric", month: "long" })}>
            <div className="px-4 py-3 border-b border-stone-100 bg-stone-50">
              <h2 className="font-bold text-stone-900 leading-tight">{formatDay(day, { weekday: "long" })}</h2>
              <p className={`text-sm leading-tight ${day === today ? "font-semibold text-orange-700" : "text-gray-500"}`}>{day === today ? t("planner.today") : formatDay(day, { day: "numeric", month: "long" })}</p>
            </div>
            <ul className="divide-y divide-stone-100">
              {MEAL_TYPES.map((meal) => {
                const slot = slots.get(`${day}_${meal}`);
                return (
                  <li key={meal} className="px-4 py-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-1">{t(`meal.${meal}`)}</p>
                    {slot?.recipe ? (
                      <div className="flex items-start justify-between gap-2">
                        <Link href={`/recipe/${slot.recipe._id}`} className="font-semibold text-stone-900 leading-snug hover:text-orange-700">{content.title(slot.recipe)}</Link>
                        <button onClick={() => removeSlot(day, meal)} className="p-1 -m-1 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50" aria-label={t("planner.remove", { meal: t(`meal.${meal}`), day: formatDay(day) })}>
                          <X className="w-4 h-4" aria-hidden />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => requireLogin() && setPicker({ date: day, mealType: meal })}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-orange-700 hover:text-orange-800 py-1"
                      >
                        <Plus className="w-4 h-4" aria-hidden />{t("planner.add", { meal: t(`meal.${meal}`) })}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {/* Conversational AI refinement */}
      {plan && plan.schedule.length > 0 && (
        <section className="panel p-4 sm:p-6 mt-8">
          <h2 className="flex items-center gap-2 text-lg font-bold text-stone-900"><Sparkles className="w-5 h-5 text-orange-600" aria-hidden />{t("planner.refineTitle")}</h2>
          <p className="text-gray-500 mt-1 mb-4">{t("planner.refineHint")}</p>
          <form onSubmit={e => { e.preventDefault(); handleRefinePlan(); }} className="flex flex-col sm:flex-row gap-3">
            <label className="flex-1">
              <span className="sr-only">{t("planner.request")}</span>
              <input type="text" value={chatInput} maxLength={500} onChange={(e) => setChatInput(e.target.value)} placeholder={t("planner.requestPlaceholder")} className="input-field" />
            </label>
            <button type="submit" disabled={refining || !chatInput.trim()} className="btn-primary">
              {refining ? t("planner.updating") : t("planner.update")}
            </button>
          </form>
        </section>
      )}

      {picker && (
        <PlannerSlotModal
          date={picker.date}
          mealType={picker.mealType}
          onClose={() => setPicker(null)}
          onSaved={setPlan}
        />
      )}
    </div>
  );
}
