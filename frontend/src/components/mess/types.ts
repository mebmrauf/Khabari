export type MessMember = { _id: string; name: string; isManager: boolean; active: boolean; hasAccount: boolean };

export type Mess = {
  _id: string;
  name: string;
  inviteCode?: string; // managers only
  members: MessMember[];
  me: { memberId: string; isManager: boolean };
};

export type EntryKind = "bazar" | "shared" | "deposit";

export type MessEntry = {
  _id: string;
  kind: EntryKind;
  day: string;
  amount: number;
  note: string;
  paidBy: string | null;
  order: string | null;
  createdBy: string;
};

export type MessMeal = { member: string; day: string; count: number };

export type MemberSummary = {
  memberId: string;
  name: string;
  active: boolean;
  meals: number;
  mealCost: number;
  sharedCost: number;
  cost: number;
  paid: number;
  balance: number;
};

export type MonthSummary = {
  totalBazar: number;
  totalShared: number;
  totalDeposits: number;
  totalMeals: number;
  mealRate: number;
  sharedEach: number;
  fundCash: number;
  unsplitBazar: number;
  members: MemberSummary[];
};

export type MonthData = { mess: Mess; month: string; summary: MonthSummary; meals: MessMeal[]; entries: MessEntry[] };

// Calendar days in the phone's own time zone
export const dayKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const parseDayKey = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const shiftDay = (day: string, days: number) => {
  const date = parseDayKey(day);
  date.setDate(date.getDate() + days);
  return dayKey(date);
};

export const shiftMonth = (month: string, months: number) => {
  const [y, m] = month.split("-").map(Number);
  const date = new Date(y, m - 1 + months, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
};

// Meals shown as 2, 1.5, 0.5
export const formatMeals = (count: number) => String(Math.round(count * 10) / 10);
