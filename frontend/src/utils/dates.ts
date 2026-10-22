// Meal plan days are "YYYY-MM-DD" strings in the user's local calendar

export const toDayKey = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

// API dates are stored as UTC midnight, so the first 10 characters are the day
export const apiDayKey = (iso: string): string => iso.slice(0, 10);

export const nextDays = (count: number, from = new Date()): string[] =>
  Array.from({ length: count }, (_, i) => {
    const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
    return toDayKey(d);
  });

export const formatDay = (day: string, options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
  new Date(`${day}T00:00:00`).toLocaleDateString("en-GB", options);
