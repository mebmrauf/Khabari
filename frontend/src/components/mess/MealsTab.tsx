"use client";
import { useMemo, useState } from "react";
import { toast } from "react-toastify";
import { ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import axiosInstance from "../../utils/axiosInstance";
import { getErrorMessage } from "../../utils/errors";
import { useT, useLang, formatDate } from "../../i18n";
import { dayKey, parseDayKey, shiftDay, formatMeals, type MonthData } from "./types";

const STEP = 1;

// Today when viewing this month, otherwise the month's last day
const defaultDay = (month: string, today: string) =>
  today.startsWith(month) ? today : dayKey(new Date(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0));

// One day at a time: a row per member with a meal counter
export default function MealsTab({ data, month, onMonthChange, onSaved }: {
  data: MonthData;
  month: string;
  onMonthChange: (month: string) => void;
  onSaved: () => Promise<unknown>;
}) {
  const t = useT();
  const lang = useLang();
  const { mess } = data;
  const today = dayKey(new Date());
  const [selectedDay, setSelectedDay] = useState(() => defaultDay(month, today));
  // The month switcher above moves the day into the chosen month
  const day = selectedDay.startsWith(month) ? selectedDay : defaultDay(month, today);
  // Unsaved counts for the day being shown
  const [edits, setEdits] = useState<{ day: string; counts: Record<string, number> }>({ day, counts: {} });
  const [saving, setSaving] = useState(false);

  const saved = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const meal of data.meals) if (meal.day === day) counts[meal.member] = meal.count;
    return counts;
  }, [data.meals, day]);

  const monthTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const meal of data.meals) totals[meal.member] = (totals[meal.member] || 0) + meal.count;
    return totals;
  }, [data.meals]);

  const draft: Record<string, number> = { ...saved, ...(edits.day === day ? edits.counts : {}) };

  const members = mess.members.filter(m => m.active);
  const canEdit = (memberId: string) => mess.me.isManager || memberId === mess.me.memberId;
  const changed = members.filter(m => (draft[m._id] || 0) !== (saved[m._id] || 0));
  const dayTotal = members.reduce((sum, m) => sum + (draft[m._id] || 0), 0);

  const goTo = (next: string) => {
    if (next > today) return;
    setSelectedDay(next);
    setEdits({ day: next, counts: {} });
    if (!next.startsWith(month)) onMonthChange(next.slice(0, 7));
  };

  const save = async () => {
    setSaving(true);
    try {
      await axiosInstance.put("/api/mess/meals", { day, counts: changed.map(m => ({ memberId: m._id, count: draft[m._id] || 0 })) });
      await onSaved();
      setEdits({ day, counts: {} });
      toast.success(t("mess.mealsSaved"));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const set = (memberId: string, count: number) =>
    setEdits(e => ({ day, counts: { ...(e.day === day ? e.counts : {}), [memberId]: Math.max(0, Math.min(10, Math.round(count))) } }));
  const dayLabel = formatDate(lang, parseDayKey(day), { weekday: "short", day: "numeric", month: "short" });

  return (
    <div className="max-w-2xl space-y-4">
      <div className="panel p-2 flex items-center justify-between gap-2">
        <button className="btn-ghost btn-sm !px-2" onClick={() => goTo(shiftDay(day, -1))} aria-label={t("mess.prevDay")}>
          <ChevronLeft className="w-5 h-5" aria-hidden />
        </button>
        <div className="text-center">
          <p className="font-bold text-stone-900">{t("mess.mealsFor", { day: dayLabel })}</p>
          {day !== today && <button className="text-sm font-semibold text-orange-700 hover:underline" onClick={() => goTo(today)}>{t("mess.today")}</button>}
        </div>
        <button className="btn-ghost btn-sm !px-2" onClick={() => goTo(shiftDay(day, 1))} disabled={day >= today} aria-label={t("mess.nextDay")}>
          <ChevronRight className="w-5 h-5" aria-hidden />
        </button>
      </div>

      <p className="text-sm text-gray-500">{t("mess.mealsHint")}</p>

      <ul className="panel divide-y divide-stone-100">
        {members.map(member => {
          const count = draft[member._id] || 0;
          const editable = canEdit(member._id);
          return (
            <li key={member._id} className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="font-semibold text-stone-900 truncate">
                  {member.name}{member._id === mess.me.memberId && <span className="text-gray-500 font-normal"> ({t("mess.you")})</span>}
                </p>
                <p className="text-sm text-gray-500">{t("mess.monthMeals", { count: formatMeals(monthTotals[member._id] || 0) })}</p>
              </div>
              {editable ? (
                <div className="inline-flex items-center gap-1 bg-stone-50 border border-stone-200 rounded-xl p-1 flex-shrink-0" role="group" aria-label={member.name}>
                  <button type="button" className="qty-btn" onClick={() => set(member._id, count - STEP)} disabled={count <= 0} aria-label={`${t("mess.less")}: ${member.name}`}>
                    <Minus className="w-4 h-4" aria-hidden />
                  </button>
                  <span className="w-10 text-center text-lg font-bold text-stone-900" aria-live="polite">{formatMeals(count)}</span>
                  <button type="button" className="qty-btn" onClick={() => set(member._id, count + STEP)} aria-label={`${t("mess.more")}: ${member.name}`}>
                    <Plus className="w-4 h-4" aria-hidden />
                  </button>
                </div>
              ) : (
                <span className="text-lg font-bold text-stone-900 w-24 text-center">{formatMeals(count)}</span>
              )}
            </li>
          );
        })}
        <li className="flex items-center justify-between px-4 py-3 bg-stone-50 rounded-b-2xl">
          <span className="font-semibold text-stone-700">{t("mess.dayTotal")}</span>
          <span className="text-lg font-bold text-stone-900 w-24 text-center">{formatMeals(dayTotal)}</span>
        </li>
      </ul>

      <div className="flex items-center justify-end gap-3">
        {changed.length > 0 && <span className="text-sm text-amber-700">{t("mess.unsaved")}</span>}
        <button onClick={save} disabled={saving || changed.length === 0} className="btn-primary btn-lg">{t("mess.saveMeals")}</button>
      </div>
    </div>
  );
}
