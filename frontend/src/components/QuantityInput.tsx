"use client";
import { Minus, Plus } from "lucide-react";
import { quantityStep } from "../utils/format";
import { useT, useCatalogue } from "../i18n";
import type { ProductUnit } from "../types";

// +/- control that steps in sensible amounts for the unit (1 pcs, 0.25 kg, 50 g...).
// Never goes below `min` (one step by default); pass min={0} where reaching 0 removes the item.
export default function QuantityInput({ value, unit, onChange, min, label }: { value: number; unit: ProductUnit; onChange: (value: number) => void; min?: number; label?: string }) {
  const step = quantityStep(unit);
  const lowest = min ?? step;
  const round = (n: number) => Math.round(n * 100) / 100;
  const t = useT();
  const { qty } = useCatalogue();
  return (
    <div className="inline-flex items-center gap-1 bg-stone-50 border border-stone-200 rounded-xl p-1" role="group" aria-label={label ? t("common.quantityOf", { name: label }) : t("common.quantity")}>
      <button type="button" className="qty-btn" aria-label={t("common.decrease")} onClick={() => onChange(round(Math.max(lowest, value - step)))}>
        <Minus className="w-4 h-4" aria-hidden />
      </button>
      <span className="min-w-[4.25rem] text-center font-semibold text-stone-900" aria-live="polite">{qty(value, unit)}</span>
      <button type="button" className="qty-btn" aria-label={t("common.increase")} onClick={() => onChange(round(value + step))}>
        <Plus className="w-4 h-4" aria-hidden />
      </button>
    </div>
  );
}
