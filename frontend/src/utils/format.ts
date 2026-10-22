import type { OrderAddress, ProductUnit } from "../types";

export const shortId = (id: string) => `#${id.slice(-8).toUpperCase()}`;

export const formatAddress = (address: Partial<OrderAddress> | undefined) => {
  if (!address) return "";
  return [address.street, address.area, address.city].filter(Boolean).join(", ");
};

const WHOLE_UNITS: ProductUnit[] = ["pcs", "dozen", "pack", "bundle"];

export const isWholeUnit = (unit: ProductUnit) => WHOLE_UNITS.includes(unit);

// How much the +/- buttons change a quantity, and the smallest amount that can be ordered
export const quantityStep = (unit: ProductUnit) =>
  isWholeUnit(unit) ? 1 : unit === "g" || unit === "ml" ? 50 : 0.25;

// Starting amount when adding to the cart: one unit, or 250 g / 250 ml
export const defaultQuantity = (unit: ProductUnit) => unit === "g" || unit === "ml" ? 250 : 1;

// 2, 1.5, 0.25 without trailing zeros
export const formatNumber = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");

export const formatQuantity = (quantity: number, unit: ProductUnit) => `${formatNumber(quantity)} ${unit}`;

export const money = (amount: number) => `৳${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
