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

// One id per action the server must not record twice (an order, a baki entry): if a slow network
// times out and the user taps again, the resend carries the same id
export const newRequestId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// Bangla keyboards type ০-৯; phone numbers, NID and codes need 0-9
export const latinDigits = (text: string) => text.replace(/[০-৯]/g, d => String(d.charCodeAt(0) - 0x09e6));

// 2, 1.5, 0.25 without trailing zeros
export const formatNumber = (value: number) =>
  Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, "").replace(/\.$/, "");

export const formatQuantity = (quantity: number, unit: ProductUnit) => `${formatNumber(quantity)} ${unit}`;

// Lakh grouping, as written in Bangladesh: ৳1,25,000.50
const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const paisa = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (amount: number) => `৳${(Number.isInteger(amount) ? whole : paisa).format(amount)}`;

// Bangla screens show Bangla digits (৳১,২৫,০০০), as bKash and newspapers do. Inputs accept both (latinDigits).
const BANGLA_DIGITS = "০১২৩৪৫৬৭৮৯";
export const banglaDigits = (text: string) => text.replace(/[0-9]/g, d => BANGLA_DIGITS[Number(d)]);
