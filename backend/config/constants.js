// Shared enums and business rules used by models, validators and controllers

// Roles stored on user accounts. The single admin is the account in .env, not a user role.
export const ROLES = ['user', 'shopkeeper', 'delivery'];

export const RECIPE_STATUSES = ['Pending', 'Approved', 'Rejected'];

export const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

// Catalogue selling units. Count-based units are always ordered in whole numbers.
export const PRODUCT_UNITS = ['kg', 'g', 'l', 'ml', 'pcs', 'dozen', 'pack', 'bundle'];
export const WHOLE_NUMBER_UNITS = ['pcs', 'dozen', 'pack', 'bundle'];
// Fish, meat and vegetables never weigh exactly what was ordered; the shop enters the real amount within this share
export const WEIGHED_UNITS = ['kg', 'g', 'l', 'ml'];
export const WEIGHT_VARIANCE = 0.1;
// What the customer wants when an item is out of stock
export const IF_MISSING = ['call', 'similar', 'remove'];
export const COMPLAINT_REASONS = ['missing', 'damaged', 'wrong', 'quality', 'other'];
export const COMPLAINT_STATUSES = ['Open', 'Shop replied', 'Resolved', 'Rejected'];
// How long after delivery a problem can be reported
export const COMPLAINT_WINDOW_HOURS = 24;

// Order lifecycle: placed -> shop accepts (or rejects) -> preparing -> out for delivery -> delivered
export const ORDER_STATUSES = ['Pending', 'Accepted', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled', 'Rejected'];
export const CUSTOMER_CANCELLABLE_STATUSES = ['Pending', 'Accepted'];
export const CLOSED_ORDER_STATUSES = ['Delivered', 'Cancelled', 'Rejected'];
export const SHOP_PROGRESS_STATUSES = ['Preparing', 'Out for Delivery', 'Delivered'];

export const PAYMENT_METHODS = ['COD', 'Online'];
// Unpaid: COD not yet collected. Pending: online payment started. Refund Due: paid online but money must go back.
// Refund Processing: SSLCommerz accepted the refund and the bank hasn't completed it yet (see utils/refundCheck.js)
export const PAYMENT_STATUSES = ['Unpaid', 'Pending', 'Paid', 'Failed', 'Refund Due', 'Refund Processing', 'Refunded'];

// Pending = application waiting for admin review
export const STORE_STATUSES = ['Pending', 'Active', 'Suspended', 'Rejected'];

// Fees are in BDT and can be overridden from .env.
// DELIVERY_FEE is the default for new shops; each shop can set its own.
export const DELIVERY_FEE = Number(process.env.DELIVERY_FEE ?? 60);
export const SERVICE_FEE = Number(process.env.SERVICE_FEE ?? 20);

export const POINTS = {
    RECIPE_APPROVED: 50,
    ORDER_BONUS: 5,
    ORDER_BONUS_MIN_AMOUNT: 1000,
    // Value of one point when spent at checkout, and the share of the items total it may cover
    VALUE_BDT: Number(process.env.POINT_VALUE_BDT ?? 0.5),
    MAX_DISCOUNT_SHARE: 0.2,
};

// Shops are searched within this distance; each shop then applies its own delivery radius
export const MAX_SHOP_SEARCH_KM = 15;

export const VERIFICATION_CODE_TTL_MINUTES = 15;
export const VERIFICATION_RESEND_COOLDOWN_SECONDS = 60;
export const VERIFICATION_MAX_ATTEMPTS = 5;
