import { translateText } from "../../shared/messages.mjs";
import { z } from 'zod';
import {
    RECIPE_STATUSES, MEAL_TYPES, ORDER_STATUSES, PRODUCT_UNITS, PAYMENT_METHODS, SHOP_PROGRESS_STATUSES,
    IF_MISSING, COMPLAINT_REASONS,
} from '../config/constants.js';
import { removeUploads } from './errorHandler.js';

// Validates req.body against a zod schema and replaces it with the parsed (stripped, coerced) value
export const validateRequest = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
        const issues = result.error.issues;
        const first = issues[0];
        const field = first.path.join('.');
        const localizedIssue = issue => {
            if (req.lang !== 'bn') return issue.message;
            const translated = translateText(issue.message, 'bn');
            if (translated !== issue.message) return translated;
            if (issue.code === 'too_small') return `কমপক্ষে ${issue.minimum} হতে হবে।`;
            if (issue.code === 'too_big') return `সর্বোচ্চ ${issue.maximum} হতে পারবে।`;
            if (issue.code === 'invalid_value') return 'তালিকা থেকে সঠিক মান বেছে নিন।';
            return 'এই ঘরে সঠিক তথ্য দিন।';
        };
        const labels = {
            name: 'নাম', email: 'ইমেইল', password: 'পাসওয়ার্ড', newPassword: 'নতুন পাসওয়ার্ড',
            currentPassword: 'বর্তমান পাসওয়ার্ড', phone: 'ফোন', code: 'কোড', title: 'শিরোনাম',
            description: 'বিবরণ', subject: 'বিষয়', message: 'বার্তা', price: 'দাম',
            quantity: 'পরিমাণ', amount: 'টাকার পরিমাণ', fullName: 'পূর্ণ নাম', street: 'ঠিকানা',
            city: 'শহর', area: 'এলাকা', postcode: 'পোস্টকোড', storeName: 'দোকানের নাম',
            nidNumber: 'এনআইডি নম্বর', tradeLicense: 'ট্রেড লাইসেন্স', deliveryFee: 'ডেলিভারি ফি',
            minOrder: 'সর্বনিম্ন অর্ডার', openTime: 'খোলার সময়', closeTime: 'বন্ধের সময়',
            rewardPoints: 'রিওয়ার্ড পয়েন্ট', note: 'নোট', day: 'তারিখ', date: 'তারিখ',
            'address.fullName': 'পূর্ণ নাম', 'address.phone': 'ফোন', 'address.street': 'ঠিকানা',
            'address.city': 'শহর', 'address.area': 'এলাকা', 'address.postcode': 'পোস্টকোড',
            'address.location': 'লোকেশন',
        };
        const fullPath = first.path.join('.');
        const lastPart = first.path[first.path.length - 1];
        const label = req.lang === 'bn' ? (labels[fullPath] || labels[lastPart] || labels[first.path[0]] || 'তথ্য') : field;
        removeUploads(req);
        return res.status(400).json({
            success: false,
            message: field ? `${label}: ${localizedIssue(first)}` : localizedIssue(first),
            errors: issues.map(issue => ({ path: issue.path.join('.'), message: localizedIssue(issue) })),
        });
    }
    req.body = result.data;
    next();
};

// Multipart forms send arrays/objects as JSON strings; this parses them before validation
const jsonField = (schema) => z.preprocess((value) => {
    if (typeof value !== 'string') return value;
    try {
        return JSON.parse(value);
    } catch {
        return value;
    }
}, schema);

const boolField = z.preprocess(
    (value) => value === 'true' ? true : value === 'false' ? false : value,
    z.boolean()
);

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD');
const text = (max, label = 'This field') => z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);

// --- Users ---

const emailField = z.string().trim().toLowerCase().email("Please enter a valid email");
const passwordField = (label = "Password") => z.string().min(8, `${label} must be at least 8 characters`).max(128);

// Bangladeshi mobile numbers, stored as +8801XXXXXXXXX
export const normalizePhone = (value) => {
    const digits = String(value).replace(/[\s-]/g, '').replace(/^\+?88/, '');
    return `+88${digits}`;
};
const phoneField = z.preprocess(
    (value) => typeof value === 'string' ? value.replace(/[\s-]/g, '') : value,
    z.string()
        .regex(/^(?:\+?88)?01[3-9]\d{8}$/, "Please enter a valid Bangladeshi mobile number (01XXXXXXXXX)")
        .transform(normalizePhone)
);

const locationField = z.object({
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
});

const profileAddressSchema = z.object({
    street: z.string().trim().max(200).default(''),
    area: z.string().trim().max(80).default(''),
    city: z.string().trim().max(60).default(''),
    postcode: z.string().trim().max(10).default(''),
    notes: z.string().trim().max(300).default(''),
    location: locationField.optional(),
});

export const registerSchema = z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(60),
    email: emailField,
    password: passwordField(),
    phone: z.union([phoneField, z.literal('').transform(() => undefined)]).optional(),
});

// A browser's Web Push subscription (PushSubscription.toJSON()); the endpoint host is checked in the controller
export const pushSubscriptionSchema = z.object({
    endpoint: z.string().trim().max(1000),
    keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
    lang: z.enum(['en', 'bn']).optional(),
});

export const loginSchema = z.object({
    email: emailField,
    password: z.string().min(1, "Password is required").max(128),
});

// Admin login also carries the authenticator code when two-step login is on (ADMIN_TOTP_SECRET)
export const adminLoginSchema = loginSchema.extend({ code: z.string().trim().max(6).optional() });

export const codeSchema = z.object({
    code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the email"),
});

export const forgotPasswordSchema = z.object({ email: emailField });

export const resetPasswordSchema = z.object({
    email: emailField,
    code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code from the email"),
    newPassword: passwordField("New password"),
});

export const changeEmailSchema = z.object({
    newEmail: emailField,
    password: z.string().min(1, "Enter your password to confirm"),
});

export const profileUpdateSchema = z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(60).optional(),
    // Empty string removes the phone number
    phone: z.union([phoneField, z.literal('')]).optional(),
    address: profileAddressSchema.optional(),
    // The whole list is sent each time; at most 5
    savedAddresses: z.array(z.object({
        label: text(40, 'Label'),
        fullName: z.string().trim().max(80).default(''),
        phone: z.union([phoneField, z.literal('')]).default(''),
        street: z.string().trim().max(200).default(''),
        area: z.string().trim().max(80).default(''),
        city: z.string().trim().max(60).default(''),
        notes: z.string().trim().max(300).default(''),
        location: locationField.optional(),
    })).max(5, "You can save up to 5 addresses").optional(),
    preferences: z.object({
        dietaryRestrictions: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
        budget: z.coerce.number().min(0).max(1_000_000).default(0),
        householdSize: z.coerce.number().int().min(1).max(30).default(1),
    }).optional(),
});

export const changePasswordSchema = z.object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordField("New password"),
});

// --- Products & categories ---

const productShape = z.object({
    name: text(120, 'Name'),
    nameBn: z.string().trim().max(120),
    description: text(2000, 'Description'),
    descriptionBn: z.string().trim().max(2000),
    price: z.coerce.number().positive("Typical price must be greater than 0"),
    unit: z.enum(PRODUCT_UNITS),
    category: text(60, 'Category'),
    subCategory: text(60, 'Sub-category'),
    bestseller: boolField,
    aliases: jsonField(z.array(z.string().trim().min(1).max(60)).max(20)),
});

// Defaults apply only when adding a product: an edit that leaves a field out must keep its current
// value (Bangla name, aliases used for recipe matching, bestseller flag), not reset it.
export const productSchema = productShape.extend({
    nameBn: productShape.shape.nameBn.default(''),
    descriptionBn: productShape.shape.descriptionBn.default(''),
    bestseller: productShape.shape.bestseller.default(false),
    aliases: productShape.shape.aliases.default([]),
});

export const productUpdateSchema = productShape.partial().extend({ id: objectId });

export const idSchema = z.object({ id: objectId });

export const categorySchema = z.object({
    id: objectId.optional(),
    name: text(60, 'Category name'),
    nameBn: z.string().trim().max(60).default(''),
    value: z.string().trim().min(1, "Category value is required").max(60)
        .regex(/^[a-z0-9_]+$/, "Value may only contain lowercase letters, numbers and _"),
    subCategories: z.array(z.object({
        name: text(60, 'Sub-category name'),
        nameBn: z.string().trim().max(60).default(''),
        value: z.string().trim().min(1).max(60).regex(/^[a-z0-9_]+$/, "Value may only contain lowercase letters, numbers and _"),
    })).default([]),
});

// --- Recipes ---

const ingredientSchema = z.object({
    name: text(80, 'Ingredient name'),
    nameBn: z.string().trim().max(80).default(''),
    product: objectId.nullish(),
    quantity: z.coerce.number().positive("Ingredient quantity must be greater than 0"),
    unit: text(20, 'Unit'),
    optional: z.boolean().default(false),
});

export const recipeSchema = z.object({
    title: text(120, 'Title'),
    titleBn: z.string().trim().max(120).default(''),
    description: text(2000, 'Description'),
    descriptionBn: z.string().trim().max(2000).default(''),
    ingredients: jsonField(z.array(ingredientSchema).min(1, "Add at least one ingredient").max(50)),
    steps: jsonField(z.array(text(1000, 'Step')).min(1, "Add at least one step").max(50)),
    stepsBn: jsonField(z.array(z.string().trim().max(1000)).max(50)).default([]),
    prepTime: z.coerce.number().int().min(1).max(1440).optional(),
    servingSize: z.coerce.number().int().min(1).max(100).optional(),
});

export const recipeStatusSchema = z.object({
    recipeId: objectId,
    status: z.enum(RECIPE_STATUSES),
});

// --- Planner & AI ---

const slotSchema = z.object({
    date: dateString,
    mealType: z.enum(MEAL_TYPES),
    recipe: objectId,
});

export const planSchema = z.object({
    startDate: dateString,
    endDate: dateString,
    schedule: z.array(slotSchema).max(100),
});

export const setSlotSchema = z.object({
    date: dateString,
    mealType: z.enum(MEAL_TYPES),
    recipeId: objectId,
});

export const removeSlotSchema = z.object({
    date: dateString,
    mealType: z.enum(MEAL_TYPES),
});

export const suggestPlanSchema = z.object({
    days: z.coerce.number().int().min(1).max(14).default(7),
    mealsPerDay: z.coerce.number().int().min(1).max(4).default(3),
    startDate: dateString.optional(),
});

export const refinePlanSchema = z.object({
    prompt: text(500, 'Request'),
});

export const suggestVarietySchema = z.object({
    mealType: z.enum(MEAL_TYPES).optional(),
    limit: z.coerce.number().int().min(1).max(10).default(5),
});

// --- Grocery list ---

export const generateCartSchema = z.object({ mealPlanId: objectId });

export const updateCartSchema = z.object({
    // checked: "already have it"; remove: take the item off the list
    items: z.array(z.object({ _id: objectId, checked: z.boolean().optional(), remove: z.boolean().optional() })).max(300),
});

// --- Orders & payments ---

export const orderAddressSchema = z.object({
    fullName: text(80, 'Full name'),
    phone: phoneField,
    street: text(200, 'Street address'),
    area: z.string().trim().max(80).optional().default(''),
    city: text(60, 'City'),
    notes: z.string().trim().max(300).optional().default(''),
    location: locationField,
});

export const placeOrderSchema = z.object({
    storeId: objectId,
    items: z.array(z.object({
        productId: objectId,
        quantity: z.coerce.number().positive().max(1000),
        ifMissing: z.enum(IF_MISSING).optional(),
    })).min(1, "Your cart is empty").max(200),
    address: orderAddressSchema,
    paymentMethod: z.enum(PAYMENT_METHODS),
    usePoints: z.boolean().default(false),
    source: z.enum(['shop', 'grocery-list']).default('shop'),
    // Idempotency key from the app (see placeOrder)
    requestId: z.string().trim().min(8).max(64).optional(),
    ifMissing: z.enum(IF_MISSING).default('call'),
    wantsPhoto: z.boolean().default(false),
});

export const orderIdSchema = z.object({ orderId: objectId });
// wallet: open bKash or Nagad straight away instead of the gateway's full list of payment options
export const paymentInitSchema = orderIdSchema.extend({ wallet: z.enum(['bkash', 'nagad']).optional() });

export const userSuspendSchema = z.object({ id: objectId, suspended: z.boolean() });

export const adminOrderStatusSchema = z.object({
    orderId: objectId,
    status: z.enum(['Cancelled', 'Delivered']),
    reason: text(300, 'Reason'),
});

// --- Shops ---

const timeField = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use the 24-hour format HH:MM");

const shopFields = {
    storeName: text(80, 'Shop name'),
    phone: phoneField,
    street: text(200, 'Street address'),
    area: z.string().trim().max(80).default(''),
    city: text(60, 'City'),
    lat: z.coerce.number().min(-90).max(90),
    lng: z.coerce.number().min(-180).max(180),
    deliveryRadiusKm: z.coerce.number().min(0.5).max(15).default(3),
    deliveryFee: z.coerce.number().min(0).max(1000).optional(),
    minOrder: z.coerce.number().min(0).max(100000).default(0),
    openTime: timeField.default('08:00'),
    closeTime: timeField.default('22:00'),
};

export const shopApplicationSchema = z.object({
    ...shopFields,
    // Bangladeshi NIDs have 10, 13 or 17 digits
    nidNumber: z.string().trim().regex(/^(\d{10}|\d{13}|\d{17})$/, "NID number must have 10, 13 or 17 digits"),
    tradeLicense: z.string().trim().max(40).default(''),
});

// Partial update: only the fields that are sent are changed, so nothing has defaults here
export const shopSettingsSchema = z.object({
    storeName: text(80, 'Shop name').optional(),
    phone: phoneField.optional(),
    street: text(200, 'Street address').optional(),
    area: z.string().trim().max(80).optional(),
    city: text(60, 'City').optional(),
    lat: z.coerce.number().min(-90).max(90).optional(),
    lng: z.coerce.number().min(-180).max(180).optional(),
    deliveryRadiusKm: z.coerce.number().min(0.5).max(15).optional(),
    deliveryFee: z.coerce.number().min(0).max(1000).optional(),
    minOrder: z.coerce.number().min(0).max(100000).optional(),
    openTime: timeField.optional(),
    closeTime: timeField.optional(),
    acceptingOrders: z.boolean().optional(),
}).refine(data => (data.lat === undefined) === (data.lng === undefined), { message: "Send both lat and lng", path: ['lat'] });

export const inventoryItemSchema = z.object({
    productId: objectId,
    price: z.coerce.number().positive("Price must be greater than 0").max(1_000_000),
    inStock: z.boolean().default(true),
});

export const inventoryBulkSchema = z.object({
    items: z.array(inventoryItemSchema).max(1000),
});

export const productIdSchema = z.object({ productId: objectId });

export const riderInviteSchema = z.object({ email: emailField });
export const riderIdSchema = z.object({ riderId: objectId });
export const storeIdSchema = z.object({ storeId: objectId });

// The shop's changes to items, by position in the order: can't supply, real weight, or a replacement product
const itemChanges = z.array(z.object({
    index: z.number().int().min(0).max(199),
    unavailable: z.boolean().optional(),
    quantity: z.coerce.number().positive().max(1000).optional(),
    replaceWith: objectId.optional(),
})).max(200).default([]);

export const acceptOrderSchema = z.object({
    orderId: objectId,
    // Products the shop can't supply; the order total is reduced accordingly
    unavailable: z.array(objectId).max(200).default([]),
    changes: itemChanges,
    note: z.string().trim().max(300).default(''),
});

export const adjustOrderSchema = z.object({ orderId: objectId, changes: itemChanges.refine(c => c.length > 0, "Nothing to change") });

export const complaintSchema = z.object({
    orderId: objectId,
    reason: z.enum(COMPLAINT_REASONS),
    note: z.string().trim().max(500).default(''),
    // bKash/Nagad number for a cash-on-delivery refund
    refundTo: z.union([phoneField, z.literal('').transform(() => undefined)]).optional(),
});

export const complaintDecisionSchema = z.object({
    complaintId: objectId,
    reply: z.string().trim().max(500).default(''),
    refundAmount: z.coerce.number().min(0).max(1_000_000).default(0),
});

export const rejectOrderSchema = z.object({
    orderId: objectId,
    reason: text(300, 'Reason'),
});

// The customer's delivery code, needed to mark an order delivered
const deliveryCode = z.string().trim().max(8).optional();

export const shopOrderStatusSchema = z.object({
    orderId: objectId,
    status: z.enum(SHOP_PROGRESS_STATUSES),
    code: deliveryCode,
});

export const assignRiderSchema = z.object({
    orderId: objectId,
    // null = the shopkeeper delivers it personally
    riderId: objectId.nullable(),
    // Someone delivering without an account; only kept when no rider is chosen
    deliveryName: z.string().trim().max(60, 'Name is too long').optional(),
});

export const riderLinkSchema = z.object({ code: z.string().regex(/^[0-9a-f]{32}$/, 'This invite link has expired or was already used') });

export const riderStatusSchema = z.object({
    orderId: objectId,
    status: z.enum(['Out for Delivery', 'Delivered']),
    code: deliveryCode,
});

export const payoutSchema = z.object({
    storeId: objectId,
    // paid: Khabari sent money to the shop; received: the shop paid Khabari (fees it kept from cash orders)
    direction: z.enum(['paid', 'received']),
    amount: z.coerce.number().positive().max(10_000_000),
    note: text(200, 'Reference'),
});

export const storeVerifySchema = z.object({ id: objectId, verified: z.boolean() });

export const reviewSchema = z.object({
    storeId: objectId,
    rating: z.coerce.number().int().min(1).max(5),
    comment: z.string().trim().max(500).optional().default(''),
});

// --- Baki khata ---

export const khataCustomerSchema = z.object({
    name: text(80, 'Name'),
    phone: z.union([phoneField, z.literal('')]).default(''),
    // Optional: links the entry to a Khabari account so the customer can see their balance
    email: z.union([emailField, z.literal('')]).default(''),
});

export const khataEntrySchema = z.object({
    customerId: objectId,
    type: z.enum(['credit', 'payment']),
    amount: z.coerce.number().positive("Amount must be greater than 0").max(10_000_000),
    note: z.string().trim().max(200).default(''),
    // Idempotency key from the app (see addKhataEntry)
    requestId: z.string().trim().min(8).max(64).optional(),
});

// --- Mess ---

export const messCreateSchema = z.object({
    name: text(60, 'Mess name'),
});

export const messJoinSchema = z.object({
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{6}$/, 'The invite code has 6 letters and numbers'),
});

export const messUpdateSchema = z.object({
    name: text(60, 'Mess name').optional(),
    newCode: z.boolean().optional(),
});

export const messMemberSchema = z.object({
    name: text(60, 'Name'),
});

export const messMemberUpdateSchema = z.object({
    name: text(60, 'Name').optional(),
    isManager: z.boolean().optional(),
    active: z.boolean().optional(),
});

export const messMealsSchema = z.object({
    day: dateString,
    counts: z.array(z.object({
        memberId: objectId,
        count: z.coerce.number().int('Meals are whole numbers').min(0).max(10),
    })).min(1).max(50),
});

export const messEntrySchema = z.object({
    kind: z.enum(['bazar', 'shared', 'deposit']),
    amount: z.coerce.number().positive('Amount must be greater than 0').max(10_000_000),
    day: dateString,
    note: z.string().trim().max(200).default(''),
    // Empty means paid from the mess fund
    paidBy: z.union([objectId, z.literal('')]).optional().transform(v => v || null),
});

export const messOrderSchema = z.object({
    orderId: objectId,
    day: dateString,
});

// --- Admin ---

export const storeDecisionSchema = z.object({
    storeId: objectId,
    action: z.enum(['approve', 'reject', 'suspend', 'reactivate']),
    reason: z.string().trim().max(300).default(''),
}).refine(data => data.action !== 'reject' || data.reason, { message: "Give a reason so the applicant knows what to fix", path: ['reason'] });

// --- Bounties ---

export const bountySchema = z.object({
    title: text(120, 'Title'),
    description: text(1000, 'Description'),
    rewardPoints: z.coerce.number().int().min(1, "Reward points must be positive").max(10000),
});

export const bountySubmitSchema = z.object({ bountyId: objectId, recipeId: objectId });
export const bountyAcceptSchema = z.object({ bountyId: objectId, submissionId: objectId });
export const bountyIdSchema = z.object({ bountyId: objectId });

// --- Contact ---

export const messageReplySchema = z.object({ id: objectId, reply: text(3000, 'Reply') });

export const contactSchema = z.object({
    name: text(80, 'Name'),
    email: z.string().trim().toLowerCase().email("Please enter a valid email"),
    subject: text(150, 'Subject'),
    message: text(3000, 'Message'),
});
