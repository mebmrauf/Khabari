// Shapes of the objects returned by the Khabari API

export type Role = "user" | "shopkeeper" | "delivery";

export type LatLng = { lat: number; lng: number };

export type ProfileAddress = {
  street: string;
  area: string;
  city: string;
  postcode: string;
  notes: string;
  location?: LatLng;
};

export type User = {
  _id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  phone: string;
  role: Role;
  points: number;
  address?: ProfileAddress;
  // Other people's addresses the user orders to, e.g. "Ammu's house"
  savedAddresses?: SavedAddress[];
  preferences?: { dietaryRestrictions: string[]; budget: number; householdSize: number };
  riderOf?: string | null;
};

export type SavedAddress = OrderAddress & { label: string };

export type ProductUnit = "kg" | "g" | "l" | "ml" | "pcs" | "dozen" | "pack" | "bundle";

export type Product = {
  _id: string;
  name: string;
  nameBn?: string;
  description: string;
  descriptionBn?: string;
  price: number; // typical price per unit
  unit: ProductUnit;
  image: string[];
  category: string;
  subCategory: string;
  aliases?: string[];
  bestseller?: boolean;
  // Present when listed for a specific shop
  shopPrice?: number;
  inStock?: boolean;
  // The shop's price before its last change, when that was within 30 days
  previousPrice?: number;
  priceChangedAt?: string;
};

export type Category = {
  _id: string;
  name: string;
  nameBn?: string;
  value: string;
  subCategories: { name: string; nameBn?: string; value: string }[];
};

export type Shop = {
  _id: string;
  storeName: string;
  phone: string;
  address: { street: string; area: string; city: string };
  location: LatLng;
  deliveryRadiusKm: number;
  deliveryFee: number;
  minOrder: number;
  openTime: string;
  closeTime: string;
  acceptingOrders: boolean;
  isOpen: boolean;
  photos: string[];
  rating: number;
  reviewCount: number;
  // Median minutes from order to door over the last 30 deliveries (null until there are 5)
  usualDeliveryMinutes?: number | null;
  verified?: boolean;
  distanceKm?: number;
  productCount?: number;
  deliversHere?: boolean;
  reviews?: { name: string; rating: number; comment: string; createdAt: string }[];
};

export type Ingredient = { name: string; nameBn?: string; quantity: number; unit: string; optional?: boolean; product?: string | null };

export type Recipe = {
  _id: string;
  title: string; titleBn?: string;
  description: string;
  descriptionBn?: string;
  author?: { _id: string; name: string } | string;
  ingredients: Ingredient[];
  steps: string[];
  stepsBn?: string[];
  prepTime?: number;
  servingSize?: number;
  images: string[];
  status: "Pending" | "Approved" | "Rejected";
  likesCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  createdAt: string;
};

export type MealType = "Breakfast" | "Lunch" | "Dinner" | "Snack";

export type MealSlot = {
  _id?: string;
  date: string;
  mealType: MealType;
  recipe: { _id: string; title: string; titleBn?: string; prepTime?: number; images?: string[] } | null;
};

export type MealPlan = { _id: string; startDate: string; endDate: string; schedule: MealSlot[] };

export type GroceryItem = { _id: string; product: string; name: string; nameBn?: string; quantity: number; unit: ProductUnit; checked: boolean };

export type GroceryQuote = Shop & { total: number; available: string[]; missing: string[];
  missingItems?: { name: string; nameBn?: string; product: string }[]; coverage: number };

export type OrderAddress = {
  fullName: string;
  phone: string;
  street: string;
  area?: string;
  city: string;
  notes?: string;
  location?: LatLng;
};

export type OrderStatus = "Pending" | "Accepted" | "Preparing" | "Out for Delivery" | "Delivered" | "Cancelled" | "Rejected";
export type PaymentStatus = "Unpaid" | "Pending" | "Paid" | "Failed" | "Refund Due" | "Refund Processing" | "Refunded";

export type OrderItem = {
  product: string;
  name: string;
  nameBn?: string;
  image: string;
  unit: ProductUnit;
  quantity: number;
  price: number;
  lineTotal: number;
  unavailable: boolean;
  // Set once the shop changed the item (real weight or a replacement)
  orderedQuantity?: number;
  replacedFrom?: string;
  ifMissing?: IfMissing;
};

export type IfMissing = "call" | "similar" | "remove";
export type ComplaintReason = "missing" | "damaged" | "wrong" | "quality" | "other";
export type Complaint = {
  _id: string;
  reason: ComplaintReason;
  status: "Open" | "Shop replied" | "Resolved" | "Rejected";
  shopReply: string;
  adminNote: string;
  refundAmount: number;
  createdAt: string;
};

export type Order = {
  _id: string;
  user?: { _id: string; name: string } | string;
  store: { _id: string; storeName: string; phone?: string; address?: { street: string; area: string; city: string } } | string;
  source: "shop" | "grocery-list";
  items: OrderItem[];
  itemsTotal: number;
  deliveryFee: number;
  serviceFee: number;
  pointsUsed: number;
  pointsDiscount: number;
  totalAmount: number;
  address: OrderAddress;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; at: string; note: string }[];
  shopNote: string;
  ifMissing?: IfMissing;
  wantsPhoto?: boolean;
  packingPhotos?: string[];
  // Only in the customer's own orders
  deliveryCode?: string;
  paymentMethod: "COD" | "Online";
  paymentStatus: PaymentStatus;
  refundDue: number;
  refundRef?: string;
  rider?: { _id: string; name: string; phone?: string } | null;
  deliveryName?: string;
  cashSettled?: boolean;
  deliveredAt?: string;
  complaint?: Complaint | null;
  createdAt: string;
};

export type Notification = { _id: string; message: string; type: string; isRead: boolean; createdAt: string };
