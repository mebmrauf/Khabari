import type { Product, Shop } from "../../types";

export type InventoryEntry = { _id: string; product: Product; price: number; inStock: boolean };

export type MyShop = Shop & {
  status: "Pending" | "Active" | "Suspended" | "Rejected";
  nidNumber: string;
  tradeLicense: string;
  inventory: InventoryEntry[];
  riders: { _id: string; name: string; email: string; phone?: string }[];
  riderInvites: { user: { _id: string; name: string; email: string }; invitedAt: string }[];
};
