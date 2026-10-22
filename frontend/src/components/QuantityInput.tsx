"use client";
import { Minus, Plus } from "lucide-react";
import { quantityStep, formatQuantity } from "../utils/format";
import type { ProductUnit } from "../types";

// +/- control that steps in sensible amounts for the unit (1 pcs, 0.25 kg, 50 g...)
export default function QuantityInput({ value, unit, onChange, min, label }: { value: number; unit: ProductUnit; onChange: (value: number) => void; min?: number; label?: string }) {
  const step = quantityStep(unit);
  const lowest = min ?? step;
  const round = (n: number) => Math.round(n * 100) / 100;
  return (
    <div className="inline-flex items-center gap-1 bg-stone-50 border border-stone-200 rounded-xl p-1" role="group" aria-label={label ? `Quantity of ${label}` : "Quantity"}>
      <button type="button" className="qty-btn" aria-label="Decrease quantity" onClick={() => onChange(round(Math.max(lowest - step, value - step)))}>
        <Minus className="w-4 h-4" aria-hidden />
      </button>
      <span className="min-w-[4.25rem] text-center font-semibold text-stone-900" aria-live="polite">{formatQuantity(value, unit)}</span>
      <button type="button" className="qty-btn" aria-label="Increase quantity" onClick={() => onChange(round(value + step))}>
        <Plus className="w-4 h-4" aria-hidden />
      </button>
    </div>
  );
}
