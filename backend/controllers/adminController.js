import userModel from "../models/userModel.js";
import orderModel from "../models/orderModel.js";
import recipeModel from "../models/recipeModel.js";
import storeModel from "../models/storeModel.js";
import productModel from "../models/productModel.js";
import categoryModel from "../models/categoryModel.js";
import contactModel from "../models/contactModel.js";
import complaintModel from "../models/complaintModel.js";
import adminLogModel from "../models/adminLogModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { notify } from "../utils/notify.js";
import { emails } from "../utils/mailer.js";
import { getPagination, paginationMeta } from "../utils/paginate.js";
import { storePoint } from "../utils/shops.js";
import { getTopSellers } from "../utils/topSellers.js";
import { CLOSED_ORDER_STATUSES, POINTS } from "../config/constants.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const dashboardStats = asyncHandler(async (req, res) => {
    const [
        users, orders, activeOrders, recipes, pendingRecipes, activeStores, pendingApplications,
        products, categories, delivered, refundsDue, unreadMessages, topSellers,
    ] = await Promise.all([
        userModel.countDocuments({}),
        orderModel.countDocuments({}),
        orderModel.countDocuments({ status: { $nin: CLOSED_ORDER_STATUSES } }),
        recipeModel.countDocuments({}),
        recipeModel.countDocuments({ status: 'Pending' }),
        storeModel.countDocuments({ status: 'Active' }),
        storeModel.countDocuments({ status: 'Pending' }),
        productModel.countDocuments({}),
        categoryModel.find({}).select('subCategories'),
        orderModel.aggregate([
            { $match: { status: 'Delivered' } },
            { $group: { _id: null, gmv: { $sum: '$totalAmount' }, serviceFees: { $sum: '$serviceFee' } } },
        ]),
        orderModel.countDocuments({ refundDue: { $gt: 0 } }),
        contactModel.countDocuments({ isRead: false }),
        getTopSellers(),
    ]);

    res.json({
        success: true,
        stats: {
            users,
            orders,
            activeOrders,
            recipes,
            pendingRecipes,
            activeStores,
            pendingApplications,
            products,
            categories: categories.length,
            subCategories: categories.reduce((sum, c) => sum + c.subCategories.length, 0),
            // Gross value of delivered orders, and the platform's share (service fees)
            revenue: delivered[0]?.gmv || 0,
            serviceFees: delivered[0]?.serviceFees || 0,
            refundsDue,
            unreadMessages,
        },
        topSellers: topSellers.items,
        topSellersAt: topSellers.computedAt,
    });
});

// Read-only list: roles change through the shop application and rider invitation flows
const getUsers = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 50, maxLimit: 200 });
    const filter = {};
    if (req.query.q) {
        const q = new RegExp(escapeRegex(String(req.query.q)), 'i');
        filter.$or = [{ name: q }, { email: q }, { phone: q }];
    }
    if (req.query.role) filter.role = String(req.query.role);

    const [users, total] = await Promise.all([
        userModel.find(filter).select('-password').populate('riderOf', 'storeName').sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
        userModel.countDocuments(filter),
    ]);
    res.json({ success: true, users, pagination: paginationMeta(total, pagination) });
});

// Suspending ends the account's sessions and live connections at once (token version bump)
const setUserSuspended = asyncHandler(async (req, res) => {
    const { id, suspended } = req.body;
    const user = await userModel.findByIdAndUpdate(id, { $set: { suspended }, ...(suspended && { $inc: { tokenVersion: 1 } }) }, { returnDocument: 'after' }).select('name suspended');
    if (!user) throw new HttpError(404, "User not found");
    if (suspended) req.app.get('io')?.in(id).disconnectSockets(true);
    res.json({ success: true, message: suspended ? `${user.name} is suspended` : `${user.name} can use Khabari again`, user });
});

const getAllRecipes = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 50, maxLimit: 200 });
    const filter = req.query.status ? { status: String(req.query.status) } : {};

    const [recipes, total] = await Promise.all([
        recipeModel.find(filter).populate('author', 'name email').sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
        recipeModel.countDocuments(filter),
    ]);
    res.json({ success: true, recipes, pagination: paginationMeta(total, pagination) });
});

const updateRecipeStatus = asyncHandler(async (req, res) => {
    const { recipeId, status } = req.body;
    const recipe = await recipeModel.findById(recipeId);
    if (!recipe) throw new HttpError(404, "Recipe not found");
    if (recipe.status === status) return res.json({ success: true, message: `Recipe is already ${status.toLowerCase()}` });

    // Points are only awarded the first time a recipe becomes approved
    const awardPoints = status === 'Approved' && !recipe.pointsAwarded;
    recipe.status = status;
    if (awardPoints) recipe.pointsAwarded = true;
    await recipe.save();

    if (awardPoints) {
        await userModel.findByIdAndUpdate(recipe.author, { $inc: { points: POINTS.RECIPE_APPROVED } });
    }

    await notify(req, recipe.author, `Your recipe "${recipe.title}" has been ${status.toLowerCase()}!`, 'recipe');
    res.json({ success: true, message: "Recipe status updated" });
});

// Shops and applications, with the verification details the admin needs to review
// Paged, searchable by shop name; the inventory is counted in the database instead of loaded
const getStores = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 50, maxLimit: 200 });
    const filter = req.query.status ? { status: String(req.query.status) } : {};
    if (req.query.q) filter.storeName = new RegExp(escapeRegex(String(req.query.q)), 'i');

    const [stores, total] = await Promise.all([
        storeModel.aggregate([
            { $match: filter },
            { $sort: { createdAt: -1 } },
            { $skip: pagination.skip },
            { $limit: pagination.limit },
            { $addFields: { inventoryCount: { $size: { $ifNull: ['$inventory', []] } } } },
            { $unset: ['inventory', 'riderInvites', 'deliveryMinutes'] },
        ]),
        storeModel.countDocuments(filter),
    ]);
    await storeModel.populate(stores, { path: 'shopkeeper', select: 'name email phone emailVerified' });

    res.json({
        success: true,
        stores: stores.map(store => ({ ...store, location: storePoint(store) })),
        pagination: paginationMeta(total, pagination),
    });
});

// "Verified shop" badge, given after someone from Khabari visited the shop in person
const setStoreVerified = asyncHandler(async (req, res) => {
    const { id, verified } = req.body;
    const store = await storeModel.findOneAndUpdate({ _id: id, status: 'Active' },
        verified ? { $set: { verified: true, verifiedAt: new Date() } } : { $set: { verified: false }, $unset: { verifiedAt: 1 } }, { returnDocument: 'after' });
    if (!store) throw new HttpError(404, "Active shop not found");
    res.json({ success: true, message: verified ? "Shop marked as verified" : "Verified badge removed" });
});

const decideStore = asyncHandler(async (req, res) => {
    const { storeId, action, reason } = req.body;
    const store = await storeModel.findById(storeId);
    if (!store) throw new HttpError(404, "Store not found");
    const shopkeeper = await userModel.findById(store.shopkeeper);

    const allowedFrom = { approve: ['Pending'], reject: ['Pending'], suspend: ['Active'], reactivate: ['Suspended'] };
    const pastTense = { approve: 'approved', reject: 'rejected', suspend: 'suspended', reactivate: 'reactivated' };
    if (!allowedFrom[action].includes(store.status)) throw new HttpError(400, `A ${store.status.toLowerCase()} shop can't be ${pastTense[action]}`);

    if (action === 'approve') {
        if (shopkeeper.role !== 'user') throw new HttpError(409, "The applicant is now a rider for another shop and can't run a shop");
        store.status = 'Active';
        store.approvedAt = new Date();
        store.rejectReason = '';
        shopkeeper.role = 'shopkeeper';
        await shopkeeper.save();
    } else if (action === 'reject') {
        store.status = 'Rejected';
        store.rejectReason = reason;
    } else if (action === 'suspend') {
        store.status = 'Suspended';
        store.rejectReason = reason;
    } else {
        store.status = 'Active';
        store.rejectReason = '';
    }
    await store.save();

    const messages = {
        approve: `Your shop "${store.storeName}" is approved and live!`,
        reject: `Your shop application was not approved: ${reason}`,
        suspend: `Your shop "${store.storeName}" has been suspended${reason ? `: ${reason}` : ''}.`,
        reactivate: `Your shop "${store.storeName}" is active again.`,
    };
    await notify(req, shopkeeper._id, messages[action], 'store');
    if (action === 'approve' || action === 'reject') emails.shopApplicationDecision(shopkeeper, store, action === 'approve');

    res.json({ success: true, message: `Shop ${pastTense[action]}` });
});

const getMessages = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 50, maxLimit: 200 });
    const [messages, total] = await Promise.all([
        contactModel.find({}).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit),
        contactModel.countDocuments({}),
    ]);
    res.json({ success: true, messages, pagination: paginationMeta(total, pagination) });
});

// Who-did-what for admin changes (written by adminAuth)
const getActivity = asyncHandler(async (req, res) => {
    const pagination = getPagination(req.query, { defaultLimit: 50, maxLimit: 200 });
    const [activity, total] = await Promise.all([
        adminLogModel.find({}).sort({ createdAt: -1 }).skip(pagination.skip).limit(pagination.limit).lean(),
        adminLogModel.estimatedDocumentCount(),
    ]);
    res.json({ success: true, activity, pagination: paginationMeta(total, pagination) });
});

// Small counts for the admin menu, refreshed every minute while the panel is open
const attentionCounts = asyncHandler(async (req, res) => {
    const [unreadMessages, pendingApplications, refundsDue, pendingRecipes, openComplaints] = await Promise.all([
        contactModel.countDocuments({ isRead: false }),
        storeModel.countDocuments({ status: 'Pending' }),
        orderModel.countDocuments({ refundDue: { $gt: 0 } }),
        recipeModel.countDocuments({ status: 'Pending' }),
        complaintModel.countDocuments({ status: { $in: ['Open', 'Shop replied'] } }),
    ]);
    res.json({ success: true, counts: { unreadMessages, pendingApplications, refundsDue, pendingRecipes, openComplaints } });
});

// Recorded only once the email is on its way, so a failure can simply be sent again
const replyToMessage = asyncHandler(async (req, res) => {
    const contact = await contactModel.findById(req.body.id);
    if (!contact) throw new HttpError(404, "Message not found");
    if (!await emails.contactReply(contact, req.body.reply)) throw new HttpError(502, "Couldn't send the email. Please try again.");
    contact.replies.push({ text: req.body.reply });
    contact.isRead = true;
    await contact.save();
    res.json({ success: true, message: "Reply sent", contact });
});

const markMessageRead = asyncHandler(async (req, res) => {
    const message = await contactModel.findByIdAndUpdate(req.body.id, { isRead: true }, { returnDocument: 'after' });
    if (!message) throw new HttpError(404, "Message not found");
    res.json({ success: true, message: "Marked as read" });
});

export {
    dashboardStats, getUsers, getAllRecipes, updateRecipeStatus,
    getStores, decideStore, setStoreVerified, getMessages, markMessageRead, attentionCounts, replyToMessage, getActivity, setUserSuspended,
};
