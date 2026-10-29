export type LatLng = { lat: number; lng: number };

export type OrderAddress = { fullName: string; phone: string; street: string; area?: string; city: string; notes?: string; location?: LatLng };

export type OrderStatus = "Pending" | "Accepted" | "Preparing" | "Out for Delivery" | "Delivered" | "Cancelled" | "Rejected";
export type PaymentStatus = "Unpaid" | "Pending" | "Paid" | "Failed" | "Refund Due" | "Refund Processing" | "Refunded";

export const ORDER_STATUSES: OrderStatus[] = ["Pending", "Accepted", "Preparing", "Out for Delivery", "Delivered", "Cancelled", "Rejected"];
export const PAYMENT_STATUSES: PaymentStatus[] = ["Unpaid", "Pending", "Paid", "Failed", "Refund Due", "Refund Processing", "Refunded"];

export const PRODUCT_UNITS = ["kg", "g", "l", "ml", "pcs", "dozen", "pack", "bundle"] as const;

export type Order = {
  _id: string;
  user?: { _id: string; name: string; email?: string; phone?: string } | null;
  store?: { _id: string; storeName: string; phone?: string } | null;
  items: { product: string; name: string; nameBn?: string; image: string; unit: string; quantity: number; price: number; lineTotal: number; unavailable: boolean }[];
  itemsTotal: number;
  deliveryFee: number;
  serviceFee: number;
  pointsDiscount: number;
  totalAmount: number;
  address: OrderAddress;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; at: string; note: string }[];
  shopNote: string;
  paymentMethod: "COD" | "Online";
  paymentStatus: PaymentStatus;
  transactionId?: string;
  refundDue: number;
  refundRef?: string;
  // Running history of refund notes, e.g. where to send a cash-order refund
  refundRemarks?: string;
  rider?: { _id: string; name: string } | null;
  createdAt: string;
};

export type Product = {
  _id: string;
  name: string;
  nameBn?: string;
  description: string;
  descriptionBn?: string;
  price: number;
  unit: string;
  image: string[];
  category: string;
  subCategory: string;
  aliases?: string[];
  bestseller?: boolean;
};

export type Category = {
  _id: string;
  name: string;
  nameBn?: string;
  value: string;
  subCategories: { name: string; nameBn?: string; value: string }[];
};

export const formatAddress = (address: Partial<OrderAddress> | undefined) =>
  address ? [address.street, address.area, address.city].filter(Boolean).join(", ") : "";

// Lakh grouping, as written in Bangladesh: ৳1,25,000.50
const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const paisa = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const money = (amount: number) => `৳${(Number.isInteger(amount) ? whole : paisa).format(amount)}`;
