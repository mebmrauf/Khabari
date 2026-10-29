import mongoose from "mongoose";
import { messModel, messMealModel, messEntryModel } from "../models/messModel.js";
import orderModel from "../models/orderModel.js";
import asyncHandler from "../utils/asyncHandler.js";
import HttpError from "../utils/httpError.js";
import { notify } from "../utils/notify.js";
import { generateInviteCode, splitMonth, setMemberActive } from "../utils/mess.js";

const monthOf = (day) => day.slice(0, 7);

// A user belongs to at most one mess at a time
const findMyMess = (userId) => messModel.findOne({ members: { $elemMatch: { user: userId, active: true } } });

const loadMyMess = async (userId) => {
    const mess = await findMyMess(userId);
    if (!mess) throw new HttpError(404, "You are not in a mess yet");
    const me = mess.members.find(m => m.active && m.user?.equals(userId));
    return { mess, me };
};

const requireManager = (me) => {
    if (!me.isManager) throw new HttpError(403, "Only a mess manager can do this");
};

const findMember = (mess, memberId) => {
    const member = mess.members.id(memberId);
    if (!member) throw new HttpError(404, "Member not found");
    return member;
};

const uniqueCode = async () => {
    for (let i = 0; i < 5; i++) {
        const code = generateInviteCode();
        if (!(await messModel.exists({ inviteCode: code }))) return code;
    }
    throw new HttpError(500, "Could not create an invite code, please try again");
};

const publicMess = (mess, me) => ({
    _id: mess._id,
    name: mess.name,
    // Only managers can share the code
    inviteCode: me.isManager ? mess.inviteCode : undefined,
    members: mess.members.map(m => ({ _id: m._id, name: m.name, isManager: m.isManager, active: m.active, hasAccount: Boolean(m.user) })),
    me: { memberId: me._id, isManager: me.isManager },
});

const getMyMess = asyncHandler(async (req, res) => {
    const mess = await findMyMess(req.user._id);
    if (!mess) return res.json({ success: true, mess: null });
    const me = mess.members.find(m => m.active && m.user?.equals(req.user._id));
    res.json({ success: true, mess: publicMess(mess, me) });
});

const createMess = asyncHandler(async (req, res) => {
    if (await findMyMess(req.user._id)) throw new HttpError(409, "You are already in a mess. Leave it first to start a new one.");
    const mess = await messModel.create({
        name: req.body.name,
        inviteCode: await uniqueCode(),
        createdBy: req.user._id,
        members: [{ user: req.user._id, name: req.user.name, isManager: true, periods: [{ from: new Date() }] }],
    });
    res.status(201).json({ success: true, message: "Mess created", mess: publicMess(mess, mess.members[0]) });
});

const joinMess = asyncHandler(async (req, res) => {
    if (await findMyMess(req.user._id)) throw new HttpError(409, "You are already in a mess. Leave it first to join another.");
    const mess = await messModel.findOne({ inviteCode: req.body.code });
    if (!mess) throw new HttpError(404, "No mess uses that code. Check it with your manager.");

    // Someone who left earlier comes back as the same member, with their history
    let member = mess.members.find(m => m.user?.equals(req.user._id));
    if (member) setMemberActive(member, true);
    else {
        mess.members.push({ user: req.user._id, name: req.user.name, periods: [{ from: new Date() }] });
        member = mess.members[mess.members.length - 1];
    }
    await mess.save();

    await Promise.all(mess.members
        .filter(m => m.isManager && m.active && m.user && !m.user.equals(req.user._id))
        .map(m => notify(req, m.user, `${req.user.name} joined ${mess.name}`, 'mess')));
    res.json({ success: true, message: `You joined ${mess.name}`, mess: publicMess(mess, member) });
});

const leaveMess = asyncHandler(async (req, res) => {
    const { mess, me } = await loadMyMess(req.user._id);
    const others = mess.members.filter(m => m.active && !m._id.equals(me._id));
    if (me.isManager && others.length > 0 && !others.some(m => m.isManager && m.user)) {
        throw new HttpError(400, "Make another member a manager before you leave");
    }
    setMemberActive(me, false);
    me.isManager = false;
    await mess.save();
    res.json({ success: true, message: `You left ${mess.name}` });
});

const updateMess = asyncHandler(async (req, res) => {
    const { mess, me } = await loadMyMess(req.user._id);
    requireManager(me);
    if (req.body.name) mess.name = req.body.name;
    if (req.body.newCode) mess.inviteCode = await uniqueCode();
    await mess.save();
    res.json({ success: true, message: req.body.newCode ? "New invite code created. The old one no longer works." : "Mess updated", mess: publicMess(mess, me) });
});

// Members without a Khabari account are added by name
const addMember = asyncHandler(async (req, res) => {
    const { mess, me } = await loadMyMess(req.user._id);
    requireManager(me);
    mess.members.push({ name: req.body.name, periods: [{ from: new Date() }] });
    await mess.save();
    res.status(201).json({ success: true, message: `${req.body.name} added`, mess: publicMess(mess, me) });
});

const updateMember = asyncHandler(async (req, res) => {
    const { mess, me } = await loadMyMess(req.user._id);
    requireManager(me);
    const member = findMember(mess, req.params.memberId);
    const { name, isManager, active } = req.body;

    if (name !== undefined) member.name = name;
    if (isManager !== undefined) {
        if (isManager && !member.user) throw new HttpError(400, "A manager needs a Khabari account");
        member.isManager = isManager;
    }
    if (active !== undefined) {
        if (!active && member._id.equals(me._id)) throw new HttpError(400, "Use Leave mess to remove yourself");
        if (active && !member.active && member.user) {
            const elsewhere = await messModel.exists({ _id: { $ne: mess._id }, members: { $elemMatch: { user: member.user, active: true } } });
            if (elsewhere) throw new HttpError(409, `${member.name} has joined another mess`);
        }
        setMemberActive(member, active);
        if (!active) member.isManager = false;
    }
    if (!mess.members.some(m => m.active && m.isManager)) throw new HttpError(400, "The mess needs at least one manager");

    await mess.save();
    if (member.user && isManager) await notify(req, member.user, `You are now a manager of ${mess.name}`, 'mess');
    res.json({ success: true, message: "Member updated", mess: publicMess(mess, me) });
});

const getMonth = asyncHandler(async (req, res) => {
    const { mess, me } = await loadMyMess(req.user._id);
    const { month } = req.params;
    const [meals, entries] = await Promise.all([
        messMealModel.find({ mess: mess._id, month }).select('member day count').lean(),
        messEntryModel.find({ mess: mess._id, month }).sort({ day: -1, createdAt: -1 }).lean(),
    ]);
    const summary = splitMonth({ members: mess.members, meals, entries, month });
    res.json({ success: true, mess: publicMess(mess, me), month, summary, meals, entries });
});

// Sets meal counts for one day. Members set their own; managers can set anyone's.
const setMeals = asyncHandler(async (req, res) => {
    const { mess, me } = await loadMyMess(req.user._id);
    const { day, counts } = req.body;

    for (const { memberId } of counts) {
        const member = findMember(mess, memberId);
        if (!me.isManager && !member._id.equals(me._id)) throw new HttpError(403, "You can only change your own meals");
    }

    await messMealModel.bulkWrite(counts.map(({ memberId, count }) => count > 0
        ? { updateOne: { filter: { mess: mess._id, member: memberId, day }, update: { $set: { count, month: monthOf(day) } }, upsert: true } }
        : { deleteOne: { filter: { mess: mess._id, member: memberId, day } } }));
    res.json({ success: true, message: "Meals saved" });
});

// Members can record bazar or shared costs they paid themselves; managers record anything
const addEntry = asyncHandler(async (req, res) => {
    const { mess, me } = await loadMyMess(req.user._id);
    const { kind, amount, day, note } = req.body;
    let paidBy = req.body.paidBy || null;

    if (kind === 'deposit' && !paidBy) throw new HttpError(400, "Choose who gave the deposit");
    if (paidBy) findMember(mess, paidBy);
    if (!me.isManager) {
        if (kind === 'deposit') throw new HttpError(403, "Deposits are recorded by the manager who receives the money");
        if (paidBy && paidBy !== String(me._id)) throw new HttpError(403, "You can only record what you paid yourself");
        paidBy = me._id;
    }

    const entry = await messEntryModel.create({ mess: mess._id, kind, amount, day, month: monthOf(day), note, paidBy, createdBy: req.user._id });

    if (kind === 'deposit') {
        const member = mess.members.id(paidBy);
        if (member?.user && !member.user.equals(req.user._id)) {
            await notify(req, member.user, `${req.user.name} recorded your deposit of ৳${amount} in ${mess.name}`, 'mess');
        }
    }
    res.status(201).json({ success: true, message: "Saved", entry });
});

const deleteEntry = asyncHandler(async (req, res) => {
    const { mess, me } = await loadMyMess(req.user._id);
    const entry = await messEntryModel.findOne({ _id: req.params.entryId, mess: mess._id });
    if (!entry) throw new HttpError(404, "Entry not found");
    if (!me.isManager && !entry.createdBy.equals(req.user._id)) throw new HttpError(403, "Only a manager or the person who added it can delete this");
    await entry.deleteOne();
    res.json({ success: true, message: "Deleted" });
});

// The member's delivered Khabari orders from the last 60 days that the mess hasn't counted yet
const importableOrders = asyncHandler(async (req, res) => {
    const { mess } = await loadMyMess(req.user._id);
    const since = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
    const [orders, used] = await Promise.all([
        orderModel.find({ user: req.user._id, status: 'Delivered', createdAt: { $gte: since } })
            .select('store totalAmount createdAt updatedAt deliveredAt items.name')
            .populate('store', 'storeName')
            .sort({ createdAt: -1 })
            .lean(),
        messEntryModel.find({ mess: mess._id, order: { $ne: null } }).distinct('order'),
    ]);
    const usedIds = new Set(used.map(String));
    res.json({
        success: true,
        orders: orders.filter(o => !usedIds.has(String(o._id))).map(o => ({
            _id: o._id,
            storeName: o.store?.storeName || 'Shop',
            // totalAmount is already lowered for items the shop couldn't supply; refundDue is that same money
            amount: o.totalAmount,
            itemCount: o.items.length,
            deliveredAt: o.deliveredAt || o.updatedAt,
        })),
    });
});

const addOrderAsBazar = asyncHandler(async (req, res) => {
    const { mess, me } = await loadMyMess(req.user._id);
    const order = await orderModel.findOne({ _id: req.body.orderId, user: req.user._id, status: 'Delivered' }).populate('store', 'storeName');
    if (!order) throw new HttpError(404, "Delivered order not found");

    const amount = order.totalAmount;
    if (amount <= 0) throw new HttpError(400, "This order has nothing left to add");
    const day = req.body.day;

    try {
        const entry = await messEntryModel.create({
            mess: mess._id, kind: 'bazar', amount, day, month: monthOf(day),
            note: `Khabari order from ${order.store?.storeName || 'a shop'}`,
            paidBy: me._id, order: order._id, createdBy: req.user._id,
        });
        res.status(201).json({ success: true, message: "Added to the mess bazar", entry });
    } catch (err) {
        if (err instanceof mongoose.mongo.MongoServerError && err.code === 11000) throw new HttpError(409, "This order is already in the mess bazar");
        throw err;
    }
});

export {
    getMyMess, createMess, joinMess, leaveMess, updateMess, addMember, updateMember,
    getMonth, setMeals, addEntry, deleteEntry, importableOrders, addOrderAsBazar,
};
